# Paperly

Paperly is a private, installable multi-page document scanner. It runs in the browser, stores the active session on the device, and does not upload document pages to a Paperly server.

## Current launch status

- **Web / PWA:** configured for production and Netlify deployment
- **Android:** Android Studio project included; it must be tested and signed before store submission
- **iOS:** Xcode project included; it must be tested and signed on a Mac before store submission
- **Store contact:** an official support email and final public domain still need to be added to `support.html` and `privacy.html`

## Run locally

Install dependencies and create the production folder:

```powershell
npm install
npm run build
npm run preview
```

Open `http://localhost:4173`. Camera access requires a secure origin or localhost.

## Deploy to Netlify

Recommended method:

1. Put this project in a GitHub repository owned by the Paperly owner.
2. In Netlify, choose **Add new project → Import an existing project**.
3. Select the repository. Netlify reads `netlify.toml` automatically.
4. Confirm build command `npm run build` and publish directory `www`.
5. Deploy, test the temporary `netlify.app` address, then connect the owner’s domain.

For a manual deployment, run `npm run build` and upload the generated `www` folder to Netlify Drop.

## Install as a web app

- Android/desktop: use the browser’s **Install app** option or Paperly’s Install button.
- iPhone/iPad: open in Safari, tap **Share**, then **Add to Home Screen**.

## Open the Android project

On a computer with Android Studio and the required Android SDK:

```powershell
npm install
npm run android:open
```

## Open the iOS project

On a Mac with Xcode:

```bash
npm install
npm run ios:open
```

## Important product limits

- Paperly has no user accounts or cloud synchronization.
- The active scan is stored only on the current device and can be removed by clearing app/site data.
- Very large scans can exceed browser storage limits; important scans should be exported promptly.
- The PDF workflow uses the browser or operating system print destination. It must be tested on the target Android and iOS devices before store submission.
