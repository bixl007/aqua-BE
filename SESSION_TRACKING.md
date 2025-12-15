# Session Tracking System Documentation

## Overview

The session tracking system provides device and IP-based user tracking without requiring authentication. It enables:

- **User Session Management** - Automatic session creation and persistence
- **Activity Tracking** - Track user behavior and interactions
- **Preference Storage** - Remember user preferences (currency, language, etc.)
- **GDPR Compliance** - Consent management and data deletion
- **Cart Persistence** - Link cart to sessions for better UX

## Architecture

### Database Schema

#### Sessions Table
```sql
sessions (
  id UUID PRIMARY KEY,
  session_id VARCHAR(255) UNIQUE,
  device_fingerprint VARCHAR(255),
  ip_address VARCHAR(45),
  user_agent TEXT,
  country VARCHAR(2),
  city VARCHAR(100),
  first_seen TIMESTAMP,
  last_seen TIMESTAMP,
  is_active BOOLEAN,
  gdpr_consent BOOLEAN,
  tracking_enabled BOOLEAN,
  metadata JSONB
)
```

#### Session Activities Table
```sql
session_activities (
  id SERIAL PRIMARY KEY,
  session_id UUID REFERENCES sessions(id),
  activity_type VARCHAR(50),
  activity_data JSONB,
  page_url VARCHAR(500),
  referrer VARCHAR(500),
  created_at TIMESTAMP
)
```

#### Session Preferences Table
```sql
session_preferences (
  session_id UUID PRIMARY KEY REFERENCES sessions(id),
  currency VARCHAR(3),
  language VARCHAR(10),
  theme VARCHAR(20),
  preferences JSONB,
  updated_at TIMESTAMP
)
```

## Backend API

### Endpoints

#### Get Current Session
```
GET /api/sessions/current
```
Returns current session with preferences.

#### Update Session
```
PATCH /api/sessions/current
Body: {
  gdpr_consent: boolean,
  tracking_enabled: boolean,
  metadata: object
}
```

#### Track Activity
```
POST /api/sessions/activities
Body: {
  activity_type: string,
  activity_data: object,
  page_url: string,
  referrer: string
}
```

#### Get Activities
```
GET /api/sessions/activities?limit=50&offset=0
```

#### Get Preferences
```
GET /api/sessions/preferences
```

#### Update Preferences
```
PATCH /api/sessions/preferences
Body: {
  currency: string,
  language: string,
  theme: string,
  preferences: object
}
```

#### Delete Session (GDPR)
```
DELETE /api/sessions/current
```

## Frontend Usage

### Using the Session Hook

```javascript
import { useSession } from '../hooks/useSession';

function MyComponent() {
  const { session, preferences, track, updatePreferences } = useSession();
  
  // Track activity
  track('product_view', { product_id: 123 });
  
  // Update preferences
  updatePreferences({ currency: 'usd' });
}
```

### Manual Session Management

```javascript
import {
  initializeSession,
  trackActivity,
  updateSessionPreferences,
  updateGDPRConsent,
} from '../lib/session';

// Initialize session
const session = await initializeSession();

// Track activity
await trackActivity('page_view', { path: '/shop' });

// Update preferences
await updateSessionPreferences({ currency: 'eur' });

// Update GDPR consent
await updateGDPRConsent(true, true);
```

## Activity Types

### Standard Activity Types

- `page_view` - Page viewed
- `shop_view` - Shop page viewed
- `cart_view` - Cart page viewed
- `checkout_start` - Checkout process started
- `checkout_step` - Checkout step changed
- `order_completed` - Order successfully completed
- `product_view` - Product viewed
- `add_to_cart` - Item added to cart
- `cart_update` - Cart item quantity updated
- `cart_remove` - Item removed from cart
- `currency_change` - Currency changed

### Custom Activities

You can track any custom activity:

```javascript
track('custom_event', {
  custom_field: 'value',
  another_field: 123,
});
```

## GDPR Compliance

### Consent Banner

The GDPR consent banner appears on first visit. Users can:
- **Accept All** - Enable tracking and consent
- **Reject All** - Disable tracking
- **Close** - Dismiss without setting consent

### Consent Management

```javascript
// Update consent
await updateGDPRConsent(true, true); // consent=true, tracking=true
await updateGDPRConsent(false, false); // consent=false, tracking=false
```

### Data Deletion

Users can request data deletion (GDPR right to be forgotten):

```javascript
import { deleteSession } from '../lib/session';

await deleteSession(); // Deletes all session data
```

## Session Lifecycle

1. **First Visit**
   - Device fingerprint generated
   - IP address captured
   - Geolocation detected
   - Session created in database
   - Cookie set (7 days expiry)
   - Session ID stored in localStorage

2. **Subsequent Visits**
   - Session ID read from cookie/localStorage
   - Session validated in database
   - Last seen timestamp updated
   - Preferences restored

3. **Activity Tracking**
   - Activities tracked automatically (if enabled)
   - Non-blocking (doesn't slow down requests)
   - Stored in `session_activities` table

4. **Session Expiration**
   - Active: Last activity < 30 minutes
   - Inactive: Last activity 30 minutes - 7 days
   - Expired: Last activity > 7 days (archived)

## Device Fingerprinting

Device fingerprint is generated from:
- User agent
- Accept language
- Accept encoding
- Screen resolution
- Timezone
- Platform

**Privacy**: Fingerprint is hashed (SHA-256) before storage.

## IP Geolocation

IP address is used to detect:
- Country code
- City (if available)

Uses free service: `ip-api.com` (45 requests/minute limit)

## Best Practices

1. **Always check tracking_enabled** before tracking:
   ```javascript
   if (session?.tracking_enabled) {
     track('event', data);
   }
   ```

2. **Don't block on tracking** - Activities are tracked asynchronously

3. **Respect user privacy** - Only track with consent

4. **Use meaningful activity types** - Makes analytics easier

5. **Include relevant data** - But don't include PII unless necessary

## Analytics Queries

### Get Session Statistics
```sql
SELECT 
  COUNT(*) as total_sessions,
  COUNT(DISTINCT device_fingerprint) as unique_devices,
  COUNT(DISTINCT ip_address) as unique_ips
FROM sessions
WHERE created_at > NOW() - INTERVAL '30 days';
```

### Get Activity Statistics
```sql
SELECT 
  activity_type,
  COUNT(*) as count,
  COUNT(DISTINCT session_id) as unique_sessions
FROM session_activities
WHERE created_at > NOW() - INTERVAL '7 days'
GROUP BY activity_type
ORDER BY count DESC;
```

### Get Conversion Funnel
```sql
SELECT 
  COUNT(DISTINCT CASE WHEN activity_type = 'shop_view' THEN session_id END) as shop_views,
  COUNT(DISTINCT CASE WHEN activity_type = 'cart_view' THEN session_id END) as cart_views,
  COUNT(DISTINCT CASE WHEN activity_type = 'checkout_start' THEN session_id END) as checkout_starts,
  COUNT(DISTINCT CASE WHEN activity_type = 'order_completed' THEN session_id END) as orders
FROM session_activities
WHERE created_at > NOW() - INTERVAL '30 days';
```

## Troubleshooting

### Session not created
- Check database connection
- Verify migrations ran successfully
- Check server logs for errors

### Activities not tracked
- Verify `tracking_enabled` is true
- Check GDPR consent status
- Verify session exists

### Preferences not saving
- Check session ID is valid
- Verify database connection
- Check API response for errors

## Security Considerations

1. **Cookies**: HttpOnly, Secure (production), SameSite=Lax
2. **IP Addresses**: Consider hashing for privacy
3. **Device Fingerprints**: Already hashed
4. **Rate Limiting**: Applied to all endpoints
5. **GDPR Compliance**: Full data deletion support

## Performance

- **Non-blocking**: Activity tracking doesn't block requests
- **Indexed**: All foreign keys and common queries are indexed
- **Cached**: Consider Redis for active sessions (future enhancement)
- **Async**: Geolocation lookup is async and doesn't block session creation



