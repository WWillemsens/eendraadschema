import { Electro_Item } from "./Electro_Item";
import { htmlspecialchars, svgTextWidth } from "../general";
import { SVGelement } from "../SVGelement";
import { SVGSymbols } from "../SVGSymbols";

export class Domotica_gestuurde_verbruiker extends Electro_Item {

    convertLegacyKeys(mykeys: Array<[string,string,any]>) {
        this.props.type                   = this.getLegacyKey(mykeys,0);
        this.props.type_externe_sturing   = this.getLegacyKey(mykeys,5);
        this.props.nr                     = this.getLegacyKey(mykeys,10);
        this.props.adres                  = this.getLegacyKey(mykeys,15);
        this.props.is_draadloos           = this.getLegacyKey(mykeys,19);
        this.props.heeft_lokale_drukknop  = this.getLegacyKey(mykeys,20);
        this.props.is_geprogrammeerd      = this.getLegacyKey(mykeys,21);
        this.props.heeft_detectie         = this.getLegacyKey(mykeys,25);
        this.props.heeft_externe_sturing  = this.getLegacyKey(mykeys,26);
    }

    resetProps() {
        this.clearProps();
        this.props.type = "Domotica gestuurde verbruiker";
        this.props.type_externe_sturing = "drukknop";
        this.props.adres = "";
        this.props.is_draadloos = true;
        this.props.heeft_lokale_drukknop = true;
        this.props.is_geprogrammeerd = true;
        this.props.heeft_detectie = false;
        this.props.heeft_externe_sturing = false;
        this.props.verbruiker_achter_symbool = false;
    }

    allowedChilds() : Array<string> { // returns an array with the type-names of allowed childs
        return ["", "Batterij", "Bel", "Boiler", "Contactdoos", "Diepvriezer", "Droogkast", "Drukknop", "Elektrische oven", "EV lader", "Ketel", "Koelkast", "Kookfornuis", "Lichtcircuit", "Lichtpunt", "Media", "Microgolfoven", "Motor", "Omvormer", "Overspanningsbeveiliging", "Schakelaars", "Stoomoven", "Transformator", "USB lader", "Vaatwasmachine", "Ventilator", "Verlenging", "Verwarmingstoestel", "Verbruiker", "Vrije tekst", "Warmtepomp/airco", "Wasmachine", "Zonnepaneel", "---", "Aansluitpunt", "Aftakdoos", "Zeldzame symbolen"];
    }

    getMaxNumChilds(): number {
        return 1;
    }

    // -- true indien de aangestuurde verbruiker achter het domoticasymbool getekend wordt i.p.v. in het kader --
    // In dat geval tekent Hierarchical_List de verbruiker als een gewoon horizontaal volgend element.

    tekentVerbruikerAchterSymbool() : boolean {
        return this.props.verbruiker_achter_symbool === true;
    }

    toHTML(mode: string) {
        let output = this.toHTMLHeader(mode);

        output += "&nbsp;" + this.nrToHtml()
               +    "Draadloos: " + this.checkboxPropToHTML('is_draadloos')
               +  ", Lokale Drukknop: " + this.checkboxPropToHTML('heeft_lokale_drukknop')
               +  ", Geprogrammeerd: " + this.checkboxPropToHTML('is_geprogrammeerd')
               +  ", Detectie: " + this.checkboxPropToHTML('heeft_detectie')
               +  ", Externe sturing: " + this.checkboxPropToHTML('heeft_externe_sturing');

        if (this.props.heeft_externe_sturing) output += ", Externe sturing: " + this.selectPropToHTML('type_externe_sturing',["drukknop","schakelaar"]);

        output += ", Verbruiker achter symbool: " + this.checkboxPropToHTML('verbruiker_achter_symbool');

        output += ", Adres/tekst: " + this.stringPropToHTML('adres',5);

        return(output);
    }

    // -- Tekent de aangestuurde verbruiker (eerste kind dat geen attribuut is), of een leeg element indien er geen is --

    private tekenAangestuurdeVerbruiker() : SVGelement {
        if (this.isActief()) {
            for (let i = 0; i<this.sourcelist.length; i++) {
                if ( this.sourcelist.active[i] && (this.sourcelist.data[i].parent == this.id )
                    && !((this.sourcelist.data[i] as Electro_Item).isAttribuut() ) ) {
                    // Op dit moment ondersteunt de tool slechts 1 kind, i.e. de aangestuurde verbruiker
                    return this.sourcelist.toSVG(this.sourcelist.data[i].id,"horizontal",35,true);
                }
            }
        }
        return new SVGelement();
    }

    toSVG(sitplan = false) {
        let mySVG:SVGelement;

        SVGSymbols.addSymbol('draadloos_klein');
        SVGSymbols.addSymbol('drukknop_klein');
        SVGSymbols.addSymbol('tijdschakelaar_klein');
        SVGSymbols.addSymbol('detectie_klein');
        SVGSymbols.addSymbol('schakelaar_klein');

        // y-coordinaat van de lijn waarin de symbolen staan (y-midden van de symbolen) en bovenkant van het kader
        let symboolY: number;
        let kaderTop: number;

        if (this.tekentVerbruikerAchterSymbool() && !sitplan) {

            // Enkel het domoticasymbool: een kader met de sturingssymbolen, de verbruiker volgt erachter op de leiding

            mySVG = new SVGelement();
            symboolY = 25;
            kaderTop = 15;

            const laatsteSymboolX = (this.props.heeft_detectie || this.props.heeft_externe_sturing) ? 70 : 54;
            const kaderBreedte = laatsteSymboolX + 16 - 21 + 1;

            mySVG.data += '<rect x="21" y="' + kaderTop + '" width="' + kaderBreedte + '" height="20" stroke="black" fill="none" />';

            mySVG.xleft = 1;
            mySVG.xright = 21 + kaderBreedte - 1;
            mySVG.yup = 25;
            mySVG.ydown = 15;

        } else {

            // Eerst de tekening van de aangestuurde verbruiker maken

            mySVG = this.tekenAangestuurdeVerbruiker();

            // We maken het aangestuurde element altijd minstens 50 x 56 pixels groot

            if (mySVG.yup + mySVG.ydown < 50) { mySVG.yup = 25; mySVG.ydown = 25; }
            if (mySVG.xleft + mySVG.xright < 56) { mySVG.xleft = 1; mySVG.xright = 55; }

            // Het kader moet breed genoeg zijn voor de teksten van de verbruiker (bv. het adres).
            // De verbruiker staat op x=26 in een kader dat begint op x=21, met 2 pixels marge aan elke kant.

            let shiftx = 0;
            if (mySVG.textLeft != null && mySVG.textLeft < 2-5) shiftx = Math.ceil(2-5 - mySVG.textLeft);
            if (mySVG.textRight != null) {
                const nodigeBreedte = Math.ceil(shiftx + mySVG.textRight + 5 + 2);
                const kaderBreedte = mySVG.xleft + mySVG.xright + 12 + shiftx;
                if (nodigeBreedte > kaderBreedte) mySVG.xright += nodigeBreedte - kaderBreedte;
            }
            mySVG.xright += shiftx;

            // De teksten zitten nu binnen het kader en moeten niet meer doorgegeven worden aan naastliggende elementen

            mySVG.textLeft = null;
            mySVG.textRight = null;
            mySVG.reserveLeft = null;

            // We plaatsen het aangestuurde element in een kader

            mySVG.data = '<svg x="' + (21+5+shiftx) + '" y="25">' + mySVG.data + '</svg>';

            mySVG.data +=   '<rect x="' + (21) + '" y="' + (5) +
                            '" width="' + (mySVG.xleft + mySVG.xright+12) +
                            '" height="' + (mySVG.yup + mySVG.ydown + 20) + '" stroke="black" fill="none" />';

            mySVG.data +=   '<line x1="' + (21) + '" x2="' + (21 + mySVG.xleft + mySVG.xright+12) + '" y1="' + (25) + '" y2="' + (25) + '" stroke="black" />';

            mySVG.xright += (21 + 12); //We shifted the element by 21 and then added a margin of 5 left and 7 right
            mySVG.yup += 25;
            mySVG.ydown += 5;

            symboolY = 15;
            kaderTop = 5;
        }

        // We plaatsen de leiding links

        mySVG.data +=   '<line x1="'+ mySVG.xleft + '" x2="' + (mySVG.xleft+20) +
                        '" y1="' + (mySVG.yup) + '" y2="' + (mySVG.yup) + '" stroke="black" />';

        // We plaatsen de symbolen bovenaan

        if (this.props.is_draadloos) mySVG.data += '<use xlink:href="#draadloos_klein" x="22" y="' + symboolY + '"></use>';
        if (this.props.heeft_lokale_drukknop) mySVG.data += '<use xlink:href="#drukknop_klein" x="38" y="' + symboolY + '"></use>';
        if (this.props.is_geprogrammeerd) mySVG.data += '<use xlink:href="#tijdschakelaar_klein" x="54" y="' + symboolY + '"></use>';
        if (this.props.heeft_detectie) mySVG.data += '<use xlink:href="#detectie_klein" x="70" y="' + symboolY + '"></use>';

        if (this.props.heeft_externe_sturing) {
            const top = kaderTop + 20; // bovenkant van het kader na verschuiving met 20 pixels
            switch(this.props.type_externe_sturing) {
                case "schakelaar":
                    mySVG.data = '<svg x="' + (0) + '" y="20">' + mySVG.data + '</svg>'
                               + '<use xlink:href="#schakelaar_klein" x="78" y="' + (top-7) + '"></use>'
                               + '<line x1="78" y1="' + (top-4) + '" x2="78" y2="' + top + '" stroke="black" />';
                    mySVG.yup += 20;
                    break;
                case "drukknop":
                default:
                    mySVG.data = '<svg x="' + (0) + '" y="20">' + mySVG.data + '</svg>'
                               + '<use xlink:href="#drukknop_klein" x="70" y="' + (top-11) + '"></use>'
                               + '<line x1="78" y1="' + (top-4) + '" x2="78" y2="' + top + '" stroke="black" />';
                    mySVG.yup += 20;
            }
        }

        //Place text below if there is any

        if (sitplan == false) {
            if (!(/^\s*$/.test(this.props.adres))) { //check if adres contains only white space
                const x = (mySVG.xright-20)/2 + 21 + 0;
                const halfwidth = svgTextWidth(htmlspecialchars(this.props.adres),10,'font-style="italic"') / 2;
                mySVG.addTextExtent(x - halfwidth, x + halfwidth);
                mySVG.data += '<text x="' + x + '" y="' + (mySVG.ydown + mySVG.yup + 10)
                        +  '" style="text-anchor:middle" font-family="Arial, Helvetica, sans-serif" font-size="10" font-style="italic">'
                        + htmlspecialchars(this.props.adres) + '</text>';

                mySVG.ydown += 15;
            }
        }

        return(mySVG);
    }

}
