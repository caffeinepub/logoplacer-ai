# Logo Placement Automation App

## Current State
New project. No existing code.

## Requested Changes (Diff)

### Add
- **Training Mode**: User uploads demo images, then draws/marks a region (rectangle) on each image to indicate where the logo should be placed. The app reads the relative position and size of the marked region within each image.
- **Logo Upload**: User uploads their logo image once. The logo is stored and associated with the training data.
- **Preference Learning**: The app saves the marked placement regions from training images. It computes the average relative placement (x%, y%, width%, height%) across all training images to derive a "learned preference."
- **Text Content Analysis**: The app reads text content from uploaded images using the browser's Canvas API to detect text-dense areas. The placement logic uses both the learned region preference and avoids text overlap where possible.
- **Batch Processing Mode**: User uploads a batch of new images. The app automatically composites the logo onto each image using the learned placement preference (relative position and proportional size). Processed images are downloadable individually or as a zip.
- **Preview & Adjust**: After batch processing, user can preview each result and fine-tune logo placement per image with drag/resize handles before downloading.
- **Session Persistence**: Training preferences (placement regions, logo) are saved to the backend so the user can return and process more batches without retraining.

### Modify
N/A (new project)

### Remove
N/A (new project)

## Implementation Plan

### Backend (Motoko)
- Store logo blob (base64 or reference via blob-storage)
- Store training sessions: list of placement regions `{ x: Float, y: Float, width: Float, height: Float }` as percentages of image dimensions
- Compute and store averaged placement preference from training data
- CRUD: save/get logo, save/get training regions, save/get computed preference
- Support multiple named "profiles" so user can have different logo placement styles

### Frontend
- **Tab 1 - Train**: 
  - Upload demo images (multiple)
  - For each demo image, show canvas overlay with pen/marker tool to draw a rectangle marking logo placement zone
  - Show detected text regions as light overlay hint
  - Save marked regions per image
  - Button to "Compute Preference" which averages all marked regions
- **Tab 2 - Logo**:
  - Upload logo image
  - Preview logo
  - Save logo to backend
- **Tab 3 - Process**:
  - Upload batch of images
  - Run auto-placement using learned preference
  - Show grid of preview thumbnails with logo composited
  - Allow drag/resize adjustment per image
  - Download individual or all as zip
- **Shared state**: active profile, logo blob, learned placement preference
