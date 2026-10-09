export class SVGelement {
  data: string;
  xleft: number;
  xright: number;
  xrightmin: number; //is basically the full width of an array of horizontal items excluding the xright of the last item
  yup: number;
  ydown: number;
  firstChildydown: number|null; //ydown of the first child, not always set
  lastChildyup: number|null; //yup of the last child, not always set
  connectorPos: Array<number|null>; // posities van de leidingen, te beginnen vanaf onderaan, null indien leeg Electro_element
  textLeft: number|null; // meest linkse x-coordinaat van adres-teksten in dit element, null indien geen tekst
  textRight: number|null; // meest rechtse x-coordinaat van adres-teksten in dit element, null indien geen tekst
  reserveLeft: number|null; // x-coordinaat waar links van tekst van het vorige element moet eindigen (bv. bord in een kring), null indien niet van toepassing

  constructor() {
    this.data = "";
    this.xleft = 0;
    this.xright = 0;
    this.xrightmin = 0;
    this.yup = 0;
    this.ydown = 0;
    this.firstChildydown = null;
    this.lastChildyup = null;
    this.connectorPos = [];
    this.textLeft = null;
    this.textRight = null;
    this.reserveLeft = null;
  }

  // -- Registreer een horizontaal bereik [left,right] dat door tekst ingenomen wordt --

  addTextExtent(left: number|null, right: number|null) {
    if (left != null) this.textLeft = (this.textLeft == null ? left : Math.min(this.textLeft, left));
    if (right != null) this.textRight = (this.textRight == null ? right : Math.max(this.textRight, right));
  }

  // -- Registreer een x-coordinaat waar tekst van het vorige element links van moet blijven --

  addReserveLeft(left: number|null) {
    if (left != null) this.reserveLeft = (this.reserveLeft == null ? left : Math.min(this.reserveLeft, left));
  }
}
