# Authentication System Documentation

## Overview

The errandBoy app uses Supabase Authentication to manage user accounts. The system supports different user types and roles within the application.

## User Types

### 1. **Guest Users (Unauthenticated)**
- Can browse available gigs
- Can view gig details
- Cannot post gigs
- Cannot apply to gigs
- Cannot access profile or personal data
- Will be prompted to login when trying to access protected features

### 2. **Regular Users (Authenticated)**
- All guest user capabilities
- Can post gigs (become gig creators)
- Can apply to gigs (become workers)
- Can view their profile
- Can manage their gigs
- Can view their applications
- Can receive messages from other users

### 3. **Gig Creators**
- Users who post gigs
- Can accept/reject applications
- Can negotiate prices with applicants
- Can mark gigs as completed
- Can rate workers after completion

### 4. **Workers**
- Users who apply to gigs
- Can submit applications with counter-offers
- Can negotiate prices with gig creators
- Can complete assigned gigs
- Can rate gig creators after completion

### 5. **Professional Users**
- Users who post or apply to professional jobs
- May have verified badges
- Higher earning potential
- Access to professional job listings

## Authentication Flow

### Sign Up Process
1. User enters email, password, full name, and optional phone
2. Supabase creates auth user
3. User profile is created in `users` table
4. User receives verification email (if email confirmation is enabled)
5. User can start using the app

### Sign In Process
1. User enters email and password
2. Supabase validates credentials
3. Session is created and stored
4. User is redirected to home screen
5. User data is loaded from `users` table

### Session Management
- Sessions are automatically persisted using Supabase's built-in session management
- Sessions refresh automatically
- `useAuth` hook provides real-time auth state updates
- All screens can check authentication status using the hook

## Protected Routes

The following features require authentication:
- Posting gigs (`/post-gig`)
- Applying to gigs
- Viewing profile (`/(tabs)/profile`)
- Viewing my gigs (`/(tabs)/gigs`)
- Messaging other users
- Accessing earnings/wallet

## User Profile Data

Each authenticated user has a profile in the `users` table with:
- `id` - UUID matching Supabase auth user ID
- `email` - User's email address
- `full_name` - Display name
- `avatar_url` - Profile picture URL
- `phone` - Contact number (optional)
- `location` - User's location (optional)
- `bio` - User bio/description
- `rating` - Average rating (0-5)
- `total_reviews` - Number of reviews received
- `completed_gigs` - Number of completed gigs
- `total_earned` - Total earnings
- `verified` - Verification status

## Implementation Details

### Auth Service (`lib/services/auth.ts`)
- `signUp()` - Create new user account
- `signIn()` - Authenticate existing user
- `signOut()` - End user session
- `getSession()` - Get current session
- `getCurrentUser()` - Get current user
- `resetPassword()` - Send password reset email
- `updatePassword()` - Update user password

### Auth Hook (`hooks/use-auth.ts`)
- Provides `user` object (null if not authenticated)
- Provides `loading` state
- Automatically updates when auth state changes
- Used throughout the app to check authentication

### UI Components
- **Login Screen** (`app/auth/login.tsx`) - Email/password login
- **Signup Screen** (`app/auth/signup.tsx`) - Create new account
- **Forgot Password Screen** (`app/auth/forgot-password.tsx`) - Password reset

## User Type Detection

The app determines user type based on:
1. **Gig Creator**: User has created gigs (check `gigs` table where `creator_id = user.id`)
2. **Worker**: User has applied to gigs (check `applications` table where `applicant_id = user.id`)
3. **Professional**: User has posted or applied to professional gigs (`gigs.professional = true`)
4. **Verified**: User has `verified = true` in their profile

## Security Features

- Row Level Security (RLS) policies in Supabase
- Users can only access their own data
- Gig creators can only modify their own gigs
- Applications are private between creator and applicant
- Password hashing handled by Supabase
- Session tokens automatically managed

## Next Steps

To enhance the authentication system:
1. Add social login (Google, Apple, Facebook)
2. Add email verification flow
3. Add phone number verification
4. Add two-factor authentication
5. Add user role management (admin, moderator)
6. Add account deletion functionality

