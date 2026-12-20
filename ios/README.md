# WashConnect for iPhone

For immediate access on iPhone, open https://washconnect-akash.vercel.app in Safari, tap Share → Add to Home Screen, enable Open as Web App if shown, then tap Add. Internet access is required.

## Xcode build

This is a Capacitor iOS source project. The downloadable iOS source ZIP includes the bundled React frontend. When cloning the full repository run npm ci, npm run build and npx cap sync ios from the repository root first.

1. Use a Mac with Xcode 26 or later. Open App/App.xcodeproj in this folder and let Swift Package Manager resolve the Capacitor dependency.
2. Select the App target and choose your Apple development team in Signing & Capabilities. Use an available bundle identifier and automatic signing.
3. Choose your connected iPhone, enable Developer Mode if prompted and run. For distribution, archive the App scheme and use Apple's TestFlight workflow with a paid developer membership.

The Django API uses the capacitor://localhost origin. No database credentials are bundled. Use the same usernames and passwords as the web app. There are no preset owner accounts. The administrator creates owners under Add shop.
