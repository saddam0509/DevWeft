// CommonJS/SEA workaround: yoga-layout's default entry uses top-level await; this exposes the same
// object, filled by initYoga() before Ink renders anything. Ink only touches Yoga inside functions.
import { loadYoga } from 'yoga-layout/load';
const Yoga = {};
export default Yoga;
export * from 'yoga-layout/load';
export async function initYoga() { Object.assign(Yoga, await loadYoga()); }
