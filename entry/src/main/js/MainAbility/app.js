// Application lifecycle. Nothing to set up: every page loads what it needs.
export default {
  onCreate() {
    console.info('Crossly started');
  },
  onDestroy() {
    console.info('Crossly stopped');
  },
};
