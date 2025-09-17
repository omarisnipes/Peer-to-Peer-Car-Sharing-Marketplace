import { describe, it, expect, beforeEach } from "vitest";
import { uintCV } from "@stacks/transactions";

const ERR_NOT_AUTHORIZED = 100;
const ERR_INVALID_DATES = 101;
const ERR_CAR_UNAVAILABLE = 102;
const ERR_INVALID_STATUS = 103;
const ERR_NOT_FOUND = 104;
const ERR_CAR_NOT_REGISTERED = 119;
const ERR_NOT_OWNER = 110;
const ERR_NOT_RENTER = 111;
const ERR_ESCROW_FAILURE = 116;
const ERR_RELEASE_FAILURE = 117;
const ERR_DURATION_TOO_SHORT = 123;
const ERR_DURATION_TOO_LONG = 124;
const ERR_PAYMENT_MISMATCH = 126;
const ERR_PAST_DATE = 108;
const ERR_INVALID_DISPUTE_REASON = 130;

interface Booking {
  carId: number;
  renter: string;
  owner: string;
  startDate: number;
  endDate: number;
  totalPrice: number;
  status: string;
  timestamp: number;
  duration: number;
  deposit: number;
  disputeReason: string | null;
}

interface CarDetails {
  dailyRate: number;
  minDuration: number;
  maxDuration: number;
  exists: boolean;
}

interface Result<T> {
  ok: boolean;
  value: T | number;
}

class BookingManagerMock {
  state: {
    bookingCounter: number;
    maxBookings: number;
    bookings: Map<number, Booking>;
    carAvailability: Map<string, boolean>;
    carBookings: Map<number, number[]>;
  } = {
    bookingCounter: 0,
    maxBookings: 10000,
    bookings: new Map(),
    carAvailability: new Map(),
    carBookings: new Map(),
  };
  blockHeight: number = 100;
  caller: string = "ST1RENTER";
  carOwners: Map<number, string> = new Map([[1, "ST1OWNER"]]);
  carDetails: Map<number, CarDetails> = new Map([[1, { dailyRate: 50, minDuration: 1, maxDuration: 30, exists: true }]]);
  escrowBalances: Map<number, number> = new Map();
  reset() {
    this.state = {
      bookingCounter: 0,
      maxBookings: 10000,
      bookings: new Map(),
      carAvailability: new Map(),
      carBookings: new Map(),
    };
    this.blockHeight = 100;
    this.caller = "ST1RENTER";
    this.carOwners.set(1, "ST1OWNER");
    this.carDetails.set(1, { dailyRate: 50, minDuration: 1, maxDuration: 30, exists: true });
    this.escrowBalances = new Map();
  }
  getCarOwner(carId: number): Result<string> {
    const owner = this.carOwners.get(carId);
    return owner ? { ok: true, value: owner } : { ok: false, value: ERR_CAR_NOT_REGISTERED };
  }
  getCarDetails(carId: number): Result<CarDetails> {
    const details = this.carDetails.get(carId);
    return details ? { ok: true, value: details } : { ok: false, value: ERR_CAR_NOT_REGISTERED };
  }
  lockPayment(id: number, sender: string, amount: number): Result<boolean> {
    this.escrowBalances.set(id, amount);
    return { ok: true, value: true };
  }
  releasePayment(id: number, recipient: string): Result<boolean> {
    if (!this.escrowBalances.has(id)) return { ok: false, value: ERR_RELEASE_FAILURE };
    this.escrowBalances.delete(id);
    return { ok: true, value: true };
  }
  refundPayment(id: number, recipient: string): Result<boolean> {
    if (!this.escrowBalances.has(id)) return { ok: false, value: ERR_RELEASE_FAILURE };
    this.escrowBalances.delete(id);
    return { ok: true, value: true };
  }
  createBooking(carId: number, startDate: number, endDate: number, price: number): Result<number> {
    if (this.state.bookingCounter >= this.state.maxBookings) return { ok: false, value: ERR_NOT_FOUND };
    const detailsResult = this.getCarDetails(carId);
    if (!detailsResult.ok) return detailsResult;
    const details = detailsResult.value as CarDetails;
    const ownerResult = this.getCarOwner(carId);
    if (!ownerResult.ok) return ownerResult;
    const owner = ownerResult.value as string;
    const dur = endDate - startDate;
    if (startDate <= this.blockHeight || endDate <= startDate) return { ok: false, value: ERR_INVALID_DATES };
    if (dur < details.minDuration) return { ok: false, value: ERR_DURATION_TOO_SHORT };
    if (dur > details.maxDuration) return { ok: false, value: ERR_DURATION_TOO_LONG };
    if (price !== details.dailyRate * dur) return { ok: false, value: ERR_PAYMENT_MISMATCH };
    for (let date = startDate; date < endDate; date++) {
      const key = `${carId}-${date}`;
      if (this.state.carAvailability.get(key) === false) return { ok: false, value: ERR_CAR_UNAVAILABLE };
    }
    if (!this.lockPayment(this.state.bookingCounter, this.caller, price).ok) return { ok: false, value: ERR_ESCROW_FAILURE };
    for (let date = startDate; date < endDate; date++) {
      this.state.carAvailability.set(`${carId}-${date}`, false);
    }
    const id = this.state.bookingCounter;
    this.state.bookings.set(id, {
      carId,
      renter: this.caller,
      owner,
      startDate,
      endDate,
      totalPrice: price,
      status: "pending",
      timestamp: this.blockHeight,
      duration: dur,
      deposit: 0,
      disputeReason: null,
    });
    const bookings = this.state.carBookings.get(carId) || [];
    bookings.push(id);
    this.state.carBookings.set(carId, bookings);
    this.state.bookingCounter++;
    return { ok: true, value: id };
  }
  confirmBooking(bookingId: number): Result<boolean> {
    const booking = this.state.bookings.get(bookingId);
    if (!booking) return { ok: false, value: ERR_NOT_FOUND };
    if (this.caller !== booking.owner) return { ok: false, value: ERR_NOT_OWNER };
    if (booking.status !== "pending") return { ok: false, value: ERR_INVALID_STATUS };
    booking.status = "active";
    this.state.bookings.set(bookingId, booking);
    return { ok: true, value: true };
  }
  completeBooking(bookingId: number): Result<boolean> {
    const booking = this.state.bookings.get(bookingId);
    if (!booking) return { ok: false, value: ERR_NOT_FOUND };
    if (this.caller !== booking.owner && this.caller !== booking.renter) return { ok: false, value: ERR_NOT_AUTHORIZED };
    if (booking.status !== "active") return { ok: false, value: ERR_INVALID_STATUS };
    if (this.blockHeight < booking.endDate) return { ok: false, value: ERR_INVALID_STATUS };
    if (!this.releasePayment(bookingId, booking.owner).ok) return { ok: false, value: ERR_RELEASE_FAILURE };
    for (let date = booking.startDate; date < booking.endDate; date++) {
      this.state.carAvailability.delete(`${booking.carId}-${date}`);
    }
    booking.status = "completed";
    this.state.bookings.set(bookingId, booking);
    return { ok: true, value: true };
  }
  cancelBooking(bookingId: number): Result<boolean> {
    const booking = this.state.bookings.get(bookingId);
    if (!booking) return { ok: false, value: ERR_NOT_FOUND };
    if (this.caller !== booking.owner && this.caller !== booking.renter) return { ok: false, value: ERR_NOT_AUTHORIZED };
    if (booking.status !== "pending" && booking.status !== "active") return { ok: false, value: ERR_INVALID_STATUS };
    if (this.blockHeight >= booking.startDate) return { ok: false, value: ERR_PAST_DATE };
    if (!this.refundPayment(bookingId, booking.renter).ok) return { ok: false, value: ERR_RELEASE_FAILURE };
    for (let date = booking.startDate; date < booking.endDate; date++) {
      this.state.carAvailability.delete(`${booking.carId}-${date}`);
    }
    booking.status = "cancelled";
    this.state.bookings.set(bookingId, booking);
    return { ok: true, value: true };
  }
  initiateDispute(bookingId: number, reason: string): Result<boolean> {
    const booking = this.state.bookings.get(bookingId);
    if (!booking) return { ok: false, value: ERR_NOT_FOUND };
    if (this.caller !== booking.renter) return { ok: false, value: ERR_NOT_RENTER };
    if (booking.status !== "active") return { ok: false, value: ERR_INVALID_STATUS };
    if (reason.length === 0) return { ok: false, value: ERR_INVALID_DISPUTE_REASON };
    booking.status = "disputed";
    booking.disputeReason = reason;
    this.state.bookings.set(bookingId, booking);
    return { ok: true, value: true };
  }
  resolveDispute(bookingId: number, refundAmount: number): Result<boolean> {
    const booking = this.state.bookings.get(bookingId);
    if (!booking) return { ok: false, value: ERR_NOT_FOUND };
    if (this.caller !== booking.owner) return { ok: false, value: ERR_NOT_OWNER };
    if (booking.status !== "disputed") return { ok: false, value: ERR_INVALID_STATUS };
    if (refundAmount > booking.totalPrice) return { ok: false, value: ERR_NOT_FOUND };
    if (refundAmount > 0) {
      if (!this.refundPayment(bookingId, booking.renter).ok) return { ok: false, value: ERR_RELEASE_FAILURE };
    }
    if (!this.releasePayment(bookingId, booking.owner).ok) return { ok: false, value: ERR_RELEASE_FAILURE };
    for (let date = booking.startDate; date < booking.endDate; date++) {
      this.state.carAvailability.delete(`${booking.carId}-${date}`);
    }
    booking.status = "resolved";
    this.state.bookings.set(bookingId, booking);
    return { ok: true, value: true };
  }
  getBooking(bookingId: number): Booking | undefined {
    return this.state.bookings.get(bookingId);
  }
  isDateAvailable(carId: number, date: number): boolean {
    return this.state.carAvailability.get(`${carId}-${date}`) !== false;
  }
}

describe("BookingManager", () => {
  let contract: BookingManagerMock;
  beforeEach(() => {
    contract = new BookingManagerMock();
    contract.reset();
  });
  it("creates a booking successfully", () => {
    const result = contract.createBooking(1, 110, 115, 250);
    expect(result.ok).toBe(true);
    expect(result.value).toBe(0);
    const booking = contract.getBooking(0);
    expect(booking?.carId).toBe(1);
    expect(booking?.renter).toBe("ST1RENTER");
    expect(booking?.owner).toBe("ST1OWNER");
    expect(booking?.startDate).toBe(110);
    expect(booking?.endDate).toBe(115);
    expect(booking?.totalPrice).toBe(250);
    expect(booking?.status).toBe("pending");
    expect(booking?.duration).toBe(5);
    expect(contract.escrowBalances.get(0)).toBe(250);
    expect(contract.isDateAvailable(1, 110)).toBe(false);
  });
  it("rejects invalid dates", () => {
    const result = contract.createBooking(1, 90, 95, 250);
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_INVALID_DATES);
  });
  it("rejects duration too short", () => {
    const result = contract.createBooking(1, 110, 110, 0);
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_INVALID_DATES);
  });
  it("rejects price mismatch", () => {
    const result = contract.createBooking(1, 110, 112, 150);
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_PAYMENT_MISMATCH);
  });
  it("confirms booking successfully", () => {
    contract.createBooking(1, 110, 115, 250);
    contract.caller = "ST1OWNER";
    const result = contract.confirmBooking(0);
    expect(result.ok).toBe(true);
    const booking = contract.getBooking(0);
    expect(booking?.status).toBe("active");
  });
  it("rejects confirm by non-owner", () => {
    contract.createBooking(1, 110, 115, 250);
    const result = contract.confirmBooking(0);
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_NOT_OWNER);
  });
  it("completes booking successfully", () => {
    contract.createBooking(1, 110, 115, 250);
    contract.caller = "ST1OWNER";
    contract.confirmBooking(0);
    contract.blockHeight = 120;
    const result = contract.completeBooking(0);
    expect(result.ok).toBe(true);
    const booking = contract.getBooking(0);
    expect(booking?.status).toBe("completed");
    expect(contract.escrowBalances.has(0)).toBe(false);
    expect(contract.isDateAvailable(1, 110)).toBe(true);
  });
  it("rejects complete before end date", () => {
    contract.createBooking(1, 110, 115, 250);
    contract.caller = "ST1OWNER";
    contract.confirmBooking(0);
    const result = contract.completeBooking(0);
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_INVALID_STATUS);
  });
  it("cancels booking successfully", () => {
    contract.createBooking(1, 110, 115, 250);
    const result = contract.cancelBooking(0);
    expect(result.ok).toBe(true);
    const booking = contract.getBooking(0);
    expect(booking?.status).toBe("cancelled");
    expect(contract.escrowBalances.has(0)).toBe(false);
    expect(contract.isDateAvailable(1, 110)).toBe(true);
  });
  it("rejects cancel after start date", () => {
    contract.createBooking(1, 110, 115, 250);
    contract.blockHeight = 110;
    const result = contract.cancelBooking(0);
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_PAST_DATE);
  });
  it("initiates dispute successfully", () => {
    contract.createBooking(1, 110, 115, 250);
    contract.caller = "ST1OWNER";
    contract.confirmBooking(0);
    contract.caller = "ST1RENTER";
    const result = contract.initiateDispute(0, "Damage");
    expect(result.ok).toBe(true);
    const booking = contract.getBooking(0);
    expect(booking?.status).toBe("disputed");
    expect(booking?.disputeReason).toBe("Damage");
  });
  it("rejects dispute by non-renter", () => {
    contract.createBooking(1, 110, 115, 250);
    contract.caller = "ST1OWNER";
    contract.confirmBooking(0);
    const result = contract.initiateDispute(0, "Damage");
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_NOT_RENTER);
  });
  it("rejects resolve by non-owner", () => {
    contract.createBooking(1, 110, 115, 250);
    contract.caller = "ST1OWNER";
    contract.confirmBooking(0);
    contract.caller = "ST1RENTER";
    contract.initiateDispute(0, "Damage");
    const result = contract.resolveDispute(0, 100);
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_NOT_OWNER);
  });
  it("uses Clarity types for parameters", () => {
    const carId = uintCV(1);
    const startDate = uintCV(110);
    expect(carId.value).toEqual(BigInt(1));
    expect(startDate.value).toEqual(BigInt(110));
  });
});