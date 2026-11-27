# Prescription-to-screen settings app

## What people can do

1. Sign up or sign in with email and password.
2. Enter an eye prescription by typing the numbers for each eye: sphere, cylinder, axis and add (reading addition).
3. Pick a device: iPhone or iPad, Android phone or tablet, Windows PC, or Mac. Then give the screen size and how far away they usually hold or sit from it.
4. Say how they will look at the screen: wearing glasses or contacts, or without them. Either answer gives a full result, and they can flip between the two on the results page.
5. Get a results page listing each setting for that device, the exact value to choose, and where to find it in the device's own settings.
6. Save prescriptions and results to their account, come back to them later, edit or delete them, and generate settings for another device from the same prescription.

## Pages

- Home: short explanation and a "Get my settings" button.
- Sign in / sign up, plus forgot-password and reset-password pages.
- Prescription form: right eye and left eye side by side, with range checks and plain-language hints for each number.
- Device step: device type, screen size, viewing distance, glasses on or off.
- Results: settings checklist for the chosen device, with a short reason beside each value.
- My prescriptions: saved prescriptions and the device results made from each.

The layout is designed for phones first, since many people will set up the phone they are holding.

## How the settings are worked out

The app calculates, it does not guess:

- Without glasses: from the sphere and cylinder values it estimates how blurred the screen is at the chosen viewing distance, then the smallest letter height the person can read comfortably, and converts that into the device's text size and zoom steps. If the screen cannot be made readable at that distance, the results say so and suggest a closer distance or wearing correction.
- With glasses or contacts: text is kept at a comfortable size for the viewing distance, with adjustments for a reading addition (larger text and a suggested distance for progressive or reading lenses) and for astigmatism (bold text and higher contrast).
- Both cases also cover brightness, warm evening colours, dark or light appearance, and reduced transparency or motion where the device offers them.

Settings covered per device:

- iPhone and iPad: Text Size step, Larger Text, Display Zoom, Bold Text, Increase Contrast, Reduce Transparency, Night Shift, True Tone, Zoom.
- Android: Font size, Display size, Bold text, High contrast text, Night Light or Eye Comfort, Magnification.
- Windows: Scale percentage, Text size percentage, ClearType, Night light, Contrast themes, Magnifier.
- Mac: display resolution choice (Larger Text to More Space), Text Size in Accessibility, Increase contrast, Reduce transparency, Night Shift, Zoom.

Android menu names vary by phone maker, so the results give the standard Android path and note that the wording can differ.

Every results page carries a short note that these are comfort settings calculated from the prescription, not medical advice or a replacement for corrective lenses.

## Technical details

- Turn on Lovable Cloud for accounts and saved data; enable email and password sign-in.
- Tables, each owner-only with row-level security and explicit grants:
  - `prescriptions`: owner, label, per-eye sphere, cylinder, axis, add, created date.
  - `device_configs`: owner, prescription reference, device type, screen size, viewing distance, correction worn (yes/no), computed settings stored as JSON, created date.
- No separate profile table: an account only needs its email.
- The calculation lives in one pure module (prescription + device + distance + correction in, list of settings out), with unit tests for the main rules: sphere to blur, blur to minimum letter size, letter size to each device's steps, and the "not readable at this distance" case.
- Device setting scales (for example the iOS text size steps and Windows scale percentages) kept as data tables in code, one per platform, so they are easy to correct.
- Prescription, device and results pages sit behind sign-in; the home page is public.
- Form validation with range limits: sphere −20 to +20, cylinder −10 to +10, axis 0 to 180, add 0 to +4, all in 0.25 steps.
- Design tokens set in the shared stylesheet; a calm, high-legibility look with large type, fitting the subject.

## Optional ideas

- Sign in with Google.
- A live preview on the results page showing sample text at the recommended size.
- Upload a photo of the prescription to fill in the numbers.
- Print or share a results page.
