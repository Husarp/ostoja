// For the tests that read the Polish texts: Node's own navigator says en-US, and a phone that is not Polish gets English.
for (const [k, value] of [['language', 'pl-PL'], ['languages', ['pl-PL']]]) Object.defineProperty(globalThis.navigator, k, { value, configurable: true });
import './tutorial.js'; import './report.js'; import './history.js'; import './crib.js';      // parts of the app that every test with the whole app needs
