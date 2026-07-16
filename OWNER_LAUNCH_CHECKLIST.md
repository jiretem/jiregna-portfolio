# Paperly owner launch checklist

Keep every account below under the owner’s control. Do not let an outside developer become the permanent owner of the app, domain, repository, signing keys, or store listings.

## Owner information still required

- [ ] Final Paperly domain
- [ ] Official public support email
- [ ] Legal publisher name: Jiregna Temesgen or a registered organization
- [ ] Countries/regions where Paperly will be offered
- [ ] Confirm final app ID (`com.jiregna.paperly`) before first store upload

## Web launch

- [ ] Create an owner-controlled private GitHub repository
- [ ] Create an owner-controlled Netlify project
- [ ] Run `npm install`, `npm run verify`, and `npm run build`
- [ ] Deploy `www` or connect the repository using `netlify.toml`
- [ ] Connect the owner’s domain and confirm HTTPS
- [ ] Test camera permission, multiple imports, editing, session restoration, offline reopening, and PDF export
- [ ] Replace the temporary contact notice in `support.html`
- [ ] Update the privacy notice with the final domain and contact

## Android preparation

- [ ] Install Android Studio and the Android SDK required by the installed Capacitor version
- [ ] Run `npm run android:open`
- [ ] Test camera, file import, local restoration, offline use and PDF export on a physical Android phone
- [ ] Create and protect the release signing key; keep an encrypted backup
- [ ] Generate a signed Android App Bundle (`.aab`)
- [ ] Create the owner’s Play Console account and complete identity/device verification
- [ ] Complete store listing, screenshots, privacy URL, app-access, content-rating and data-safety declarations
- [ ] Complete Google’s required testing track before production release

## iOS preparation

- [ ] Use a Mac with Xcode and an owner-controlled Apple Developer membership
- [ ] Run `npm run ios:open`
- [ ] Set the owner’s Apple team, bundle identifier and signing configuration in Xcode
- [ ] Test camera, file import, local restoration, offline use and PDF export on a physical iPhone
- [ ] Prepare App Store icon, screenshots, description, support URL and privacy URL
- [ ] Upload through Xcode, test with TestFlight, then submit for App Review

## Release decision

Do not submit the native packages until PDF export works correctly on physical Android and iPhone devices. The installable web app can launch first while native testing continues.
