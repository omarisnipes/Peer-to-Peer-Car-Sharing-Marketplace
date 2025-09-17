# 🚗 Peer-to-Peer Car-Sharing Marketplace

Welcome to a decentralized revolution in car sharing! This Web3 project builds a peer-to-peer marketplace on the Stacks blockchain using Clarity smart contracts. It solves real-world problems like high intermediary fees, lack of trust in centralized platforms (e.g., Turo or Uber), and insecure bookings by enabling trustless, blockchain-secured transactions between car owners and renters. Owners list their vehicles, renters book them, and smart contracts handle escrow payments, verifications, and disputes—reducing fraud and ensuring fair dealings.

## ✨ Features

🚘 **Decentralized Car Listings**: Owners register and list cars with details like model, availability, and pricing—immutably stored on-chain.

📅 **Secure Bookings**: Renters browse, book, and confirm availability with automated smart contract checks to prevent double-bookings.

💰 **Escrow Payments**: Payments are held in escrow until the booking is completed, with automatic release or refunds based on conditions.

🛡️ **Identity Verification**: Integrated user profiles with optional KYC hooks for trust, preventing fake accounts.

⚖️ **Dispute Resolution**: On-chain voting or oracle-based resolution for issues like damage claims.

⭐ **Rating System**: Post-booking reviews to build reputation scores for users.

📈 **Analytics Dashboard**: Track earnings, usage stats, and marketplace activity via on-chain queries.

🔒 **Insurance Integration**: Basic pooled insurance fund for minor incidents, funded by small booking fees.

## 🛠 How It Works

**For Car Owners (Lenders)**  
- Register your profile using the UserRegistry contract.  
- List your car via the CarRegistry contract, providing details like VIN hash, location, daily rate, and availability calendar.  
- When a renter books, the BookingManager contract locks the dates and escrows the payment.  
- After the rental, confirm completion to release funds from the PaymentEscrow contract. If issues arise, initiate a dispute through the DisputeResolver.

**For Renters**  
- Create a profile in the UserRegistry and browse available cars using on-chain queries.  
- Book a car by calling the BookingManager with your dates and payment (in STX or a wrapped token).  
- The system verifies availability and user ratings via the ReputationSystem.  
- At the end, rate the experience, and if needed, file a dispute for refunds.

**For Verifiers/Community**  
- Anyone can query the blockchain to verify bookings, ownership, or user reputations.  
- Participate in governance votes via the GovernanceDAO for marketplace rules or fee adjustments.

The entire system is powered by Clarity smart contracts on Stacks, ensuring Bitcoin-level security without relying on centralized servers.

## 📑 Smart Contracts Overview

This project involves 8 Clarity smart contracts for modularity, security, and scalability:

1. **UserRegistry.clar**: Handles user registration, profile updates, and basic verification (e.g., storing hashed IDs).  

2. **CarRegistry.clar**: Allows owners to register vehicles, update availability, and store metadata like descriptions and images (via IPFS hashes).  

3. **BookingManager.clar**: Manages booking creation, date locking, and status updates (e.g., pending, active, completed). Prevents overlaps with on-chain calendars.  

4. **PaymentEscrow.clar**: Escrows funds during bookings, releases payments on success, or handles partial refunds. Supports STX and fungible tokens.  

5. **DisputeResolver.clar**: Initiates disputes, collects evidence (e.g., IPFS uploads), and resolves via time-locked voting or oracle integration.  

6. **ReputationSystem.clar**: Tracks ratings and reviews post-booking, calculating trust scores to influence future interactions.  

7. **InsurancePool.clar**: Manages a communal fund for claims, deducting small fees from bookings and paying out on verified disputes.  

8. **GovernanceDAO.clar**: Enables token holders to propose and vote on changes, like fee structures or contract upgrades.

Each contract is designed to interact seamlessly, with traits for cross-contract calls to maintain security.

## 🚀 Getting Started

1. Set up your Stacks wallet and Clarity development environment.  
2. Deploy the contracts in order (starting with UserRegistry).  
3. Test interactions using the Clarity console—e.g., register a user, list a car, and simulate a booking.  
4. Build a frontend dApp (e.g., with React and Stacks.js) to interact with these contracts for a user-friendly experience.

This project empowers individuals in the sharing economy while cutting out middlemen—drive the future of mobility on blockchain! If you expand it, consider adding NFT-based car ownership proofs or AI oracles for damage assessment.