# errandBoy Implementation Plan - Major Features

## Overview
This document outlines the complete plan for implementing major features based on user requirements. We will execute these changes step-by-step, one feature at a time.

---

## 1. ONBOARDING & FIRST LAUNCH FLOW

### Current State
- Onboarding shows every time app launches
- No tracking of first launch
- No welcome/loading screen after signup

### Target State
- **First Launch Ever**: Show onboarding → User creates account → Show welcome screen → Enter app
- **After Account Created**: Skip onboarding, go directly to home (if logged in) or login (if logged out)
- **After Logout**: Skip onboarding, go directly to login screen
- **Welcome Screen**: Show loading screen similar to inDrive "Fair Deal" screen when app is initializing after account creation

### Implementation Steps
1. Store onboarding completion flag in AsyncStorage/SecureStore
2. Check flag on app launch - if true, skip onboarding
3. Create welcome/loading screen component
4. Update signup flow to show welcome screen
5. Update login flow to skip onboarding

### User Flow Diagram
```
First Launch → Onboarding → Signup → Welcome Screen → Home
Subsequent Launch (Logged In) → Home
Subsequent Launch (Logged Out) → Login → Home
```

---

## 2. GOOGLE MAPS INTEGRATION

### Current State
- Using react-native-maps (Apple Maps on iOS, Google Maps on Android)
- Conditional imports for web support

### Target State
- Use Google Maps on all platforms (iOS, Android, Web)
- Consistent map experience across devices

### Implementation Steps
1. Install Google Maps SDK packages
2. Configure Google Maps API keys
3. Replace all MapView instances with Google Maps
4. Update map styling and features
5. Test on all platforms

---

## 3. USER ROLE SYSTEM (PROVIDER vs SEEKER)

### Current State
- Users can both post gigs and apply to gigs
- No role distinction

### Target State
- **Provider**: User who posts gigs/jobs
- **Seeker**: User who looks for gigs/jobs
- User can switch roles in profile/settings
- Different views based on selected role

### Implementation Steps
1. Add `user_role` field to users table (provider | seeker)
2. Create role selection UI in profile/settings
3. Create role context to manage current role
4. Update home screen to show different content based on role
5. Filter gigs/applications based on role

### Role-Based Views
- **Provider View**: See posted gigs, track workers, manage jobs
- **Seeker View**: Browse available gigs, see job popups, apply to gigs

---

## 4. GIG POPUP NOTIFICATIONS (inDrive Style)

### Current State
- Notifications exist but basic
- No popup-style notifications for gig suggestions

### Target State
- When a gig matches user's skills, show popup notification (similar to inDrive)
- Popup shows:
  - Gig details (title, price, location, distance)
  - Counter offer controls (add/subtract price)
  - "Accept Offer" button
- Play sound when popup appears
- Auto-dismiss after timeout or user action

### Implementation Steps
1. Create popup notification component (inDrive style)
2. Integrate with notification system
3. Add counter offer UI (add/subtract buttons)
4. Handle accept offer action
5. Add sound notification service
6. Trigger popup when matching gig is posted

### Popup Flow
```
Gig Posted → Check User Skills → Match Found → Show Popup (with system sound) → 
User Sees Price → Can Counter (min: fair fee, max: unlimited) → Accept/Decline → 
If Accept → Show In-App Directions
```

---

## 5. DIRECTIONS & TRACKING SYSTEM

### Current State
- Maps show location but no directions
- No tracking of worker location

### Target State

#### For Seeker (Worker):
- When gig is accepted, automatically show in-app Google Maps directions to job location
- Real-time navigation to gig location (in-app, not external app)

#### For Provider (Job Owner):
- See worker's current location using real-time GPS tracking (like inDrive)
- See distance from worker to job location
- Get directions to worker's location (if needed)
- Track worker's progress to job in real-time

### Implementation Steps
1. Integrate Google Maps Directions API
2. Get user's current location (permissions)
3. Calculate route from user to gig location
4. Display directions on map
5. For provider: Track worker location (real-time updates)
6. Show distance and ETA

---

## 6. JOB COMPLETION SYSTEM

### Current State
- Basic status tracking (available, pending, accepted, completed)
- No proof of completion
- No completion acknowledgment

### Target State

#### Worker Side:
1. Mark job as "in progress" when starting
2. Take photo as proof of completion (REQUIRED - cannot skip)
3. Upload photo and mark as "completed"
4. Review the job owner/provider

#### Provider Side:
1. See worker's completion photo
2. Acknowledge/confirm completion
3. Review the worker
4. Release payment (if escrow system exists)

### Implementation Steps
1. Add completion statuses to applications table
2. Create photo upload component for workers
3. Create completion acknowledgment UI for providers
4. Integrate review system after completion
5. Update application status flow

### Completion Flow
```
Job Accepted → Worker Starts → In Progress → Worker Takes Photo → 
Upload Proof → Awaiting Confirmation → Provider Reviews Photo → 
Provider Confirms → Both Can Review → Job Completed
```

---

## 7. NOTIFICATION SYSTEM ENHANCEMENTS

### Current State
- Basic notification system exists
- No sound notifications
- Basic UI

### Target State
- Popup notifications for gig suggestions (inDrive style)
- Sound alerts when gigs match user skills
- Better notification UI/UX
- Real-time updates

### Implementation Steps
1. Update notification popup design
2. Add sound service
3. Integrate with gig matching system
4. Add notification preferences (sound on/off)

---

## IMPLEMENTATION ORDER

We will execute these features in the following order:

### Phase 1: Foundation
1. Onboarding & First Launch Flow
2. Google Maps Integration

### Phase 2: Core Features
3. User Role System
4. Gig Popup Notifications

### Phase 3: Advanced Features
5. Directions & Tracking
6. Job Completion System
7. Notification Enhancements

---

## TECHNICAL CONSIDERATIONS

### Database Changes Needed
- Add `onboarding_completed` flag (or use SecureStore)
- Add `user_role` field to users table (provider | seeker, can switch anytime)
- Add `completion_photo_url` to applications table (REQUIRED field)
- Add `completion_status` enum to applications table
- Add `minimum_price` or `fair_fee` to gigs table (for counter offer limits)

### New Dependencies
- Google Maps SDK (for in-app navigation)
- Sound notification library (system sounds)
- Image picker (already exists - for required completion photos)
- Location services (real-time GPS tracking)
- Background location (for worker tracking)

### Permissions Required
- Location (for directions and tracking)
- Camera (for completion photos)
- Notifications (for popups and sounds)

---

## CLARIFICATIONS (CONFIRMED)

1. **Role Selection**: ✅ Users can switch roles at any time
2. **Counter Offers**: ✅ Follow inDrive model - Minimum price (fair fee) that cannot go below, no maximum limit
3. **Completion Photos**: ✅ Required (not optional)
4. **Worker Tracking**: ✅ Real-time GPS tracking (like inDrive)
5. **Sound Notifications**: ✅ Use system/default sounds
6. **Directions**: ✅ In-app navigation (not opening external Google Maps app)

---

## NEXT STEPS

1. Review and confirm this plan
2. Answer clarification questions
3. Start with Phase 1, Step 1: Onboarding & First Launch Flow
4. Execute one step at a time, testing after each

