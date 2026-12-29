// Not connected: tells the seller how to connect the watch, and opens the keypad.

import router from '@system.router';

export default {
  data: {
    // Set to 'rejected' by the page that sent the seller here after Crossly answered 401.
    reason: '',
    rejected: false,
  },
  onInit() {
    this.rejected = this.reason === 'rejected';
  },
  enterToken() {
    router.replace({ uri: 'pages/keypad/keypad' });
  },
};
