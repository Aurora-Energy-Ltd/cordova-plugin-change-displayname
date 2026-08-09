# cordova-plugin-change-displayname

This repository is a fork of the original plugin created by the OutSystems Experts team.

The original plugin was created to solve an issue with application display names that
Cordova would otherwise mangle — for example names starting with a `+`, or names that
need spaces the platform build would strip out.

> **This repository is read-only.** It is published for transparency and for MABS to
> fetch from. Issues and pull requests are closed. Aurora Energy staff should raise
> changes internally.

## Purpose of this fork

To fix an `ENOENT` failure that breaks Android builds on **MABS 12 / cordova-android 10+**.

### The bug

The `after_prepare` hook `scripts/update-android-app-name.js` wrote the display name into
`platforms/android/app/src/main/res/values/strings.xml`.

From cordova-android 10 onwards that file no longer exists. The generated app name now
lives in `res/values/cdv_strings.xml`, which holds `app_name`, `launcher_name` and
`activity_name`. The hook therefore threw `ENOENT` on a file Cordova never creates.

Because a throwing hook sets `process.exitCode` to the error's string `code`, Cordova
turned this into a misleading error that aborted the entire build:

```
TypeError [ERR_INVALID_ARG_TYPE]: The "code" argument must be of type number.
Received type string ('ENOENT')
    at process.set [as exitCode] (node:internal/bootstrap/node:122:9)
    at .../node_modules/cordova/bin/cordova:32:22
```

### What was fixed

- **Target the right file.** The hook now looks for `cdv_strings.xml` first and falls back
  to `strings.xml`, so it works on both new and old cordova-android layouts.
- **Set every name in the launcher chain.** `app_name`, `launcher_name` and `activity_name`
  are all written directly. The label Android actually shows resolves
  `activity_name` → `launcher_name` → `app_name`, but that cascade only holds while the
  last two keep the stock `@string/...` indirection. Anything writing a literal into them
  breaks it, and the app then keeps its old name while this hook still reports success —
  a silent failure with a green build. `app_name` is required; the other two are updated
  when present.
- **Never abort the build.** Every failure path (missing `config.xml`, missing strings
  file, absent `app_name` resource, unparseable XML, missing `projectRoot`) now logs a
  clear message and leaves the app name unchanged instead of throwing.
- **Dropped `context.requireCordovaModule`.** The `AppName` preference is read straight
  from `config.xml` with `xml2js`, which the plugin already depends on.
  `requireCordovaModule` is deprecated in cordova-lib and only resolves Cordova's own
  modules. Platform-specific and case-insensitive preference lookup is preserved.

Only the Android hook was changed. The iOS scripts are untouched.

## Usage

Add the plugin to your OutSystems extensibility configuration, pointing at **this** fork
and pinning a tag so a later change here cannot alter a build you have already shipped:

```json
{
  "plugin": {
    "url": "https://github.com/Aurora-Energy-Ltd/cordova-plugin-change-displayname.git#v1.1.1",
    "variables": [
      { "name": "APP_NAME", "value": "Your App Name" }
    ]
  }
}
```

Pointing at the upstream `agoncalvesos` repository will reintroduce the build failure.

### If the name still does not change

The hook runs on `after_prepare`. MABS runs its own `hooks/updateStringsXml.js` on
`before_compile`, which is *later*, so it gets the last write to the strings file. If the
build log shows `Setting app_name:` with the right value and the installed app still shows
the old name, check what that hook writes before suspecting this plugin.
