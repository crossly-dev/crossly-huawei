// Order detail: the facts a seller wants at the packing table. It makes no request: the Orders page passes
// everything in as page parameters, already formatted. Read only: there is nothing to press but Back.

import router from '@system.router';

export default {
  data: {
    // Page parameters (see common/lib/orders.js, detail). An empty string hides that row.
    orderTitle: '',
    price: '',
    marketplace: '',
    buyer: '',
    shipTo: '',
    quantity: '',
    status: '',
    shipBy: '',
    sold: '',
    reference: '',
    // Derived in onInit: HML conditions stay plain booleans.
    found: false,
    missing: true,
    hasBuyer: false,
    hasShipTo: false,
    hasQuantity: false,
    hasShipBy: false,
    hasSold: false,
    hasReference: false,
  },

  onInit() {
    this.found = this.orderTitle !== '';
    this.missing = !this.found;
    this.hasBuyer = this.found && this.buyer !== '';
    this.hasShipTo = this.found && this.shipTo !== '';
    this.hasQuantity = this.found && this.quantity !== '';
    this.hasShipBy = this.found && this.shipBy !== '';
    this.hasSold = this.found && this.sold !== '';
    this.hasReference = this.found && this.reference !== '';
  },

  back() {
    router.replace({ uri: 'pages/orders/orders' });
  },
};
