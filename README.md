# cordova-plugin-change-displayname

This repository is a fork of the original plugin created by the OutSystems Experts team.

## Purpose of this fork

We are forking this plugin to apply a **NOENT bug fix** for **Android MABS 12.0+**.

### What was fixed

- **File name search was corrected** to properly locate the target file.
- **Error handling was improved** to provide clearer failures and safer behavior when files are missing or inaccessible.

## Original context

The original plugin was created to solve an issue related to application names starting with a `+`.
