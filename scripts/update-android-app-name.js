#!/usr/bin/env node

var fs = require('fs');
var path = require("path");
var xml2js = require('xml2js');
var parser = new xml2js.Parser();
var builder = new xml2js.Builder({
    xmldec: {
        version: '1.0',
        encoding: 'UTF-8'
    }
});

// cordova-android 10+ keeps the generated app name in cdv_strings.xml and no
// longer ships a strings.xml at all. Older platform versions used strings.xml.
var STRINGS_FILE_NAMES = ['cdv_strings.xml', 'strings.xml'];

module.exports = function (context) {

    if(context.opts.platforms.indexOf('android') === -1) return;

    console.log('Attempting to set app name for android');

    var projectRoot = context.opts.projectRoot;

    const usesNewStructure = fs.existsSync(path.join(projectRoot, 'platforms', 'android', 'app'));
    const basePath = usesNewStructure ? path.join(projectRoot, 'platforms', 'android', 'app', 'src', 'main') : path.join(projectRoot, 'platforms', 'android');
    var configPath = path.join(basePath, 'res', 'xml', 'config.xml');
    var valuesPath = path.join(basePath, 'res', 'values');
    var stringsPath, name;

    // A hook that throws aborts the whole build with an opaque cordova error, so
    // every failure below is reported and skipped instead of thrown.
    try {

        // make sure the android config file exists
        if (!fs.existsSync(configPath)) {
            console.error('Could not find android config.xml at ' + configPath);
            return;
        }

        stringsPath = findStringsFile(valuesPath);

        if (!stringsPath) {
            console.error('Could not find ' + STRINGS_FILE_NAMES.join(' or ') + ' in ' + valuesPath);
            return;
        }

        name = getPreference(configPath, 'AppName', 'android');

        if (name) {
            setAppName(stringsPath, name);
        } else {
            console.log('No AppName preference found in ' + configPath + ', leaving the app name unchanged');
        }

    } catch (e) {
        console.error('Failed to set the android app name, leaving it unchanged: ' + e.message);
    }
};

function findStringsFile(valuesPath) {

    return STRINGS_FILE_NAMES
        .map(function (fileName) { return path.join(valuesPath, fileName); })
        .filter(function (candidate) { return fs.existsSync(candidate); })[0];
}

function setAppName(stringsPath, name) {

    var data = parseXml(stringsPath);
    var strings = data && data.resources && data.resources.string;
    var updated = false;

    if (!strings) throw new Error('No string resources found in ' + stringsPath);

    strings.forEach(function (string) {

        if (string.$ && string.$.name === 'app_name') {

            console.log('Setting App Name: ', name);
            string._ = name;
            updated = true;
        }
    });

    if (!updated) throw new Error('No app_name string resource found in ' + stringsPath);

    fs.writeFileSync(stringsPath, builder.buildObject(data));
}

/**
 * Reads a preference out of a config.xml the same way cordova-common's
 * ConfigParser does: platform overrides win, otherwise the last matching
 * global preference, matched case-insensitively.
 *
 * Done here with xml2js rather than context.requireCordovaModule, which is
 * deprecated and only resolves cordova's own modules.
 */
function getPreference(configPath, name, platform) {

    var config = parseXml(configPath);
    var root = config && config.widget;

    if (!root) throw new Error('No widget element found in ' + configPath);

    return pickPreference(platformPreferences(root, platform), name) || pickPreference(root.preference, name);
}

function platformPreferences(root, platform) {

    var platforms = root.platform || [];

    return platforms
        .filter(function (entry) { return entry.$ && entry.$.name === platform; })
        .reduce(function (preferences, entry) { return preferences.concat(entry.preference || []); }, []);
}

function pickPreference(preferences, name) {

    return (preferences || [])
        .filter(function (preference) {
            return preference.$ && String(preference.$.name).toLowerCase() === name.toLowerCase();
        })
        .map(function (preference) { return preference.$.value; })
        .pop();
}

function parseXml(filePath) {

    var parsed = null;
    var parseError = null;

    // parseString is synchronous unless the parser is created with {async: true}
    parser.parseString(fs.readFileSync(filePath, 'UTF-8'), function (err, data) {
        parseError = err;
        parsed = data;
    });

    if (parseError) throw parseError;

    return parsed;
}
