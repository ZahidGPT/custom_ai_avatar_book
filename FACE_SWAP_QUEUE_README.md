# Face Swap Queue System

## Problem Solved

The original face swap implementation was hitting Replicate API rate limits (429 errors) because it was processing multiple avatars simultaneously. This caused requests to be throttled and failed.

## Solution Implemented

### 1. **Sequential Processing Queue**
- Avatars are now processed one at a time in a queue
- Each face swap waits for completion before starting the next
- 3-second delay between requests to be gentle with the API

### 2. **Improved Error Handling**
- Better retry logic with exponential backoff
- Proper handling of 429 rate limit errors
- Extracts `retry-after` headers from API responses
- Maximum 5 retry attempts per avatar

### 3. **Prediction Status Monitoring**
- Uses Replicate's prediction API instead of direct run
- Monitors prediction status until completion
- Handles timeouts (5 minutes max per prediction)
- Better error reporting for failed predictions

### 4. **Enhanced User Feedback**
- Shows progress messages during queue processing
- Displays success/failure counts in results
- Visual indicators for failed face swaps
- Error messages shown in the UI

## Key Changes

### Backend (`supabase/functions/face-swap/index.ts`)
- Replaced `replicate.run()` with `replicate.predictions.create()`
- Added `waitForPrediction()` function to monitor completion
- Implemented sequential processing loop
- Enhanced retry logic with proper 429 handling
- Added detailed logging for debugging

### Frontend (`src/pages/Upload.tsx`)
- Updated progress messages to indicate queue processing
- Enhanced error display for failed face swaps
- Better success/failure reporting
- Visual indicators for error states

## API Response Format

```json
{
  "success": true,
  "swappedAvatars": [
    {
      "id": "avatar_id",
      "name": "Engineer",
      "category": "Professional",
      "avatarImage": "original_avatar_url",
      "swappedImage": "swapped_image_url",
      "success": true
    },
    {
      "id": "avatar_id_2",
      "name": "Doctor",
      "category": "Professional", 
      "avatarImage": "original_avatar_url",
      "swappedImage": null,
      "error": "Rate limit exceeded",
      "success": false
    }
  ],
  "total": 2,
  "successful": 1
}
```

## Performance Characteristics

- **Processing Time**: ~30 seconds per avatar (as per your observation)
- **Queue Delay**: 3 seconds between avatars
- **Total Time**: For N avatars = (N × 30) + (N-1 × 3) seconds
- **Example**: 5 avatars = (5 × 30) + (4 × 3) = 162 seconds (~2.7 minutes)

## Rate Limit Handling

- Automatically detects 429 errors
- Extracts `retry-after` timing from API responses
- Uses exponential backoff for retries
- Respects API rate limits to prevent throttling

## Error Recovery

- Failed avatars are logged with specific error messages
- Partial success is supported (some avatars may succeed while others fail)
- Users can retry failed face swaps
- Detailed error reporting in the UI

## Monitoring

The system provides detailed console logging:
- Queue start/completion messages
- Individual avatar processing status
- Retry attempts and backoff timing
- Success/failure counts
- Error details for debugging 