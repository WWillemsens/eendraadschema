import { jsPDF } from "jspdf";
import { dialogAlert } from "../utils/DialogHelpers";

type PrintTable = {
  papersize: string;
  pages: { start: number; stop: number; info: string }[];
  starty: number;
  stopy: number;
  scale?: number;
};

type Properties = {
  dpi?: number;
  control: string;
  owner: string;
  installer: string;
  info: string;
};

type SitPlanPrint = {
  numpages: number;
  pages: { svg: string; sizex: number; sizey: number }[];
};

type StatusCallback = { innerHTML: string };

type ContentBox = { x: number; y: number; width: number; height: number };

export function printPDF(
  svg: string, // SVG van het eendraadschema
  print_table: PrintTable, // Informatie over de paginering van het eendraadschema
  properties: Properties, // Extra informatie zoals eigenaar, installateur, etc.  Ook het aantal DPI
  pagerange: string, // Pagina's die moeten worden afgedrukt, in de vorm "1-3,5,7-9" of "1,2,3" of "1-3"
  //pages: number[] = [1],                // Pagina's die moeten worden afgedrukt, standaard is pagina 1
  filename = "eendraadschema_print.pdf", // Filename van de PDF die gegenereerd wordt
  statuscallback: StatusCallback, // Via deze functie wordt de voortgang doorgegeven aan een oproepend element (doorgaans GUI)
  sitplanprint: SitPlanPrint // Informatie over het situatieschema
): void {
  let paperdetails: any;

  if (print_table.papersize === "A3") {
    paperdetails = {
      // All sizes in millimeters
      paperwidth: 420,
      paperheight: 297,
      paper_margin: 6,
      svg_padding: 2, //minimal size to keep below svg before the text boxes start
      drawnby_box_height: 0, //"Getekend met"-balk weggelaten
      owner_box_height: 20,
      owner_box_width: 80,
      place_box_width: 55, // kader "Plaats van de elektrische installatie"
    };
  } else {
    paperdetails = {
      // All sizes in millimeters
      paperwidth: 297,
      paperheight: 210,
      paper_margin: 6,
      svg_padding: 2, //minimal size to keep below svg before the text boxes start
      drawnby_box_height: 0, //"Getekend met"-balk weggelaten
      owner_box_height: 20,
      owner_box_width: 80,
      place_box_width: 55, // kader "Plaats van de elektrische installatie"
    };
  }

  let pages: (number | null)[];
  const totalPages = print_table.pages.length + sitplanprint.numpages;

  // Initialize all as null
  pages = Array(totalPages).fill(null);

  // Parse custom ranges
  const ranges = pagerange.split(",").map((r) => r.trim());
  for (const range of ranges) {
    if (range.includes("-")) {
      const [start, end] = range.split("-").map(Number);
      if (!isNaN(start) && !isNaN(end)) {
        for (let i = start; i <= end; i++) {
          if (i >= 1 && i <= totalPages) pages[i - 1] = i;
        }
      }
    } else {
      const pageNum = Number(range);
      if (!isNaN(pageNum) && pageNum >= 1 && pageNum <= totalPages) {
        pages[pageNum - 1] = pageNum;
      }
    }
  }

  /**
   * Zoekt het kader rond alle niet-witte, niet-transparante pixels en geeft dat terug in SVG-eenheden.
   * Geeft null terug als de pagina leeg is.
   */
  function findContentBox(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    scale: number,
    offx: number,
    offy: number
  ): ContentBox | null {
    const data = ctx.getImageData(0, 0, w, h).data;
    let minx = w, miny = h, maxx = -1, maxy = -1;
    for (let y = 0; y < h; y++) {
      let row = y * w * 4;
      for (let x = 0; x < w; x++) {
        const i = row + x * 4;
        if (data[i + 3] < 16) continue; // transparant
        if (data[i] > 240 && data[i + 1] > 240 && data[i + 2] > 240) continue; // wit
        if (x < minx) minx = x;
        if (x > maxx) maxx = x;
        if (y < miny) miny = y;
        if (y > maxy) maxy = y;
      }
    }
    if (maxx < 0) return null;
    return {
      x: offx + minx / scale,
      y: offy + miny / scale,
      width: (maxx - minx + 1) / scale,
      height: (maxy - miny + 1) / scale,
    };
  }

  function svgToPng(
    svg: string,
    sizex: number,
    sizey: number,
    callback: (png: string, scale: number, bbox: ContentBox | null) => void,
    offx = 0, // linkerbovenhoek van het uitsnijdkader (in SVG-eenheden)
    offy = 0,
    findContent = false // bepaal ook het kader rond de niet-witte inhoud
  ) {
    const max_height_in_mm =
      paperdetails.paperheight -
      2 * paperdetails.paper_margin -
      paperdetails.owner_box_height -
      paperdetails.drawnby_box_height -
      paperdetails.svg_padding;

    const max_width_in_mm =
      paperdetails.paperwidth - 2 * paperdetails.paper_margin;

    const dpi = properties.dpi || 300;
    const max_height_in_pixels = (max_height_in_mm / 25.4) * dpi;
    const max_width_in_pixels = (max_width_in_mm / 25.4) * dpi;

    const userScale = print_table.scale || 1;

    const scale =
      Math.min(max_height_in_pixels / sizey, max_width_in_pixels / sizex) *
      userScale;

    const scaledsvg =
      `<svg width="${sizex * scale}" height="${
        sizey * scale
      }" viewBox="${offx} ${offy} ${sizex} ${sizey}" xmlns="http://www.w3.org/2000/svg">` +
      svg +
      "</svg>";

    const url =
      "data:image/svg+xml; charset=utf8, " + encodeURIComponent(scaledsvg);

    const img = new Image();
    img.onload = function () {
      const canvas = document.createElement("canvas");
      canvas.width = img.width;
      canvas.height = img.height;
      (canvas as any).crossOrigin = "anonymous";
      const ctx = canvas.getContext("2d");
      if (ctx) {
        ctx.drawImage(img, 0, 0);
        let png: string | null = null;
        try {
          png = canvas.toDataURL("image/png");
        } catch (e) {
          if (img.complete) {
            dialogAlert(
              "Fout bij genereren PDF",
              "Er is een element in het situatieschema dat verwijst naar een andere website en dit veroorzaakt een security-error in deze browser. Dit kan bijvoorbeeld gebeuren indien u een plattegrond gemaakt heeft met online tools zoals draw.io. Probeer uw plattegrond op te slaan in een ander formaat. Indien het probleem blijft aanhouden, contacteer ons dan via het contactformulier."
            );
          } else {
            dialogAlert(
              "Fout bij genereren PDF",
              "Het genereren van de PDF is om onduidelijke redenen vastgelopen. Contacteer ons via het contactformulier."
            );
          }
          return;
        }
        const bbox = findContent
          ? findContentBox(ctx, canvas.width, canvas.height, scale, offx, offy)
          : null;
        callback(png, scale, bbox);
        URL.revokeObjectURL(url);
        canvas.remove();
      }
    };
    img.src = url;
  }

  function htmlToPDFlines(
    doc: any,
    html: string,
    boxwidth: number = paperdetails.owner_box_width
  ): string[] {
    function htmlToUnicode(html: string): string {
      const tempElement = document.createElement("div");
      tempElement.innerHTML = html;
      return tempElement.textContent || tempElement.innerText || "";
    }

    let printlines: string[] = [];
    html = html.replace(/<div>/g, "");
    let lines = html.split(/<br>|<\/div>/).map(htmlToUnicode);
    for (let line of lines) {
      let wrappedlines = doc.splitTextToSize(
        line,
        boxwidth - 2 * 2 - 3
      );
      printlines = printlines.concat(wrappedlines);
    }
    return printlines;
  }

  function init() {
    let doc: jsPDF;
    if (print_table.papersize === "A3") {
      doc = new jsPDF("landscape", "mm", "a3", true);
    } else {
      doc = new jsPDF("landscape", "mm", "a4", true);
    }
    return doc;
  }

  function addPage(
    doc: any,
    svg: string,
    sizex: number,
    sizey: number,
    callback: (doc: any, iter: number) => void,
    iter = 0,
    trim = false, // lege randen wegsnijden en de pagina beter vullen
    offx = 0,
    offy = 0
  ) {
    const canvasx = paperdetails.paperwidth - 2 * paperdetails.paper_margin;
    const canvasy =
      paperdetails.paperheight -
      2 * paperdetails.paper_margin -
      paperdetails.owner_box_height -
      paperdetails.drawnby_box_height -
      paperdetails.svg_padding;

    if (trim && sizex * sizey > 0) {
      // Eerst renderen om de werkelijke inhoud te vinden, daarna opnieuw renderen van enkel dat stuk
      // zodat de resolutie (dpi) behouden blijft.
      svgToPng(
        svg,
        sizex,
        sizey,
        function (_png, _scale, bbox) {
          const crop = computeCrop(bbox, sizex, sizey, canvasx, canvasy);
          if (crop == null) {
            addPage(doc, svg, sizex, sizey, callback, iter, false);
          } else {
            addPage(doc, svg, crop.width, crop.height, callback, iter, false, crop.x, crop.y);
          }
        },
        0,
        0,
        true
      );
      return;
    }

    svgToPng(svg, sizex, sizey, function (png, scale) {
      if (sizex * sizey > 0) {
        //width is leading
        if (sizex / sizey > canvasx / canvasy) {
          let max_height_in_mm =
            paperdetails.paperheight -
            2 * paperdetails.paper_margin -
            paperdetails.owner_box_height -
            paperdetails.drawnby_box_height -
            paperdetails.svg_padding;
          let shiftdown = (max_height_in_mm - (sizey / sizex) * canvasx) / 2;
          doc.addImage(
            png,
            "PNG",
            paperdetails.paper_margin,
            paperdetails.paper_margin + shiftdown,
            canvasx,
            (sizey / sizex) * canvasx,
            undefined,
            "FAST"
          );
        } else {
          //height is leading
          let shiftright = (canvasx - (sizex / sizey) * canvasy) / 2;
          doc.addImage(
            png,
            "PNG",
            paperdetails.paper_margin + shiftright,
            paperdetails.paper_margin,
            (sizex / sizey) * canvasy,
            canvasy,
            undefined,
            "FAST"
          );
        }
      }

      doc.setProperties({
        title: "Eendraadschema.pdf",
        subject: "Eendraadschema",
        author: "Ivan Goethals (original) / Tim Van Onckelen (React version)",
        keywords: "eendraadschema, online",
        creator: "eendraadschema.goethals-jacobs.be",
      });

      let startx = paperdetails.paperwidth - (297 - paperdetails.paper_margin); //In "A4" we fill everything, in A3 we squeeze to the right
      const x2 = startx + paperdetails.owner_box_width; // "Plaats van de elektrische installatie"
      const x3 = x2 + paperdetails.place_box_width; // "Installateur"
      const x4 = x3 + paperdetails.owner_box_width; // pagina + info

      doc.rect(
        startx, // first large box from left to right
        paperdetails.paperheight -
          paperdetails.paper_margin -
          paperdetails.drawnby_box_height -
          paperdetails.owner_box_height,
        paperdetails.owner_box_width,
        paperdetails.owner_box_height
      );
      doc.rect(
        x2, // second large box from left to right
        paperdetails.paperheight -
          paperdetails.paper_margin -
          paperdetails.drawnby_box_height -
          paperdetails.owner_box_height,
        paperdetails.place_box_width,
        paperdetails.owner_box_height
      );
      doc.rect(
        x3, // third large box from left to right
        paperdetails.paperheight -
          paperdetails.paper_margin -
          paperdetails.drawnby_box_height -
          paperdetails.owner_box_height,
        paperdetails.owner_box_width,
        paperdetails.owner_box_height
      );
      doc.rect(
        x4, // Last box at the right
        paperdetails.paperheight -
          paperdetails.paper_margin -
          paperdetails.drawnby_box_height -
          paperdetails.owner_box_height,
        paperdetails.paperwidth -
          paperdetails.paper_margin -
          startx -
          (x4 - startx),
        paperdetails.drawnby_box_height + paperdetails.owner_box_height
      );

      const fontSize = 8;
      const textHeight = fontSize * 0.352778; // 1 point = 0.352778 mm

      doc.setFont("helvetica", "bold");
      doc.setFontSize(fontSize);

      // Maximum aantal regels dat in de kaders past, gerekend vanaf de offset van de eerste regel
      const lineHeight = textHeight * doc.getLineHeightFactor();
      const boxBottom =
        paperdetails.paperheight -
        paperdetails.paper_margin -
        paperdetails.drawnby_box_height;
      const boxTop = boxBottom - paperdetails.owner_box_height;
      const maxLines = (firstLineOffset: number) =>
        Math.max(
          0,
          Math.floor(
            (boxBottom - 1 - (boxTop - textHeight / 6 + firstLineOffset)) /
              lineHeight
          ) + 1
        );
      const bodyLines = maxLines(textHeight * (1 + 1.2) + 1.5);
      const infoLines = maxLines(textHeight * (1 + 1.2) + 1.5);

      let page = iter + 1;
      let maxpages = print_table.pages.length + sitplanprint.numpages;

      let pagename =
        iter < print_table.pages.length ? "Eendraadschema" : "Situatieschema";

      // Paginanummer en soort schema op dezelfde regel
      doc.text(
        pagename + " - pagina " + page + "/" + maxpages,
        x4 + 2, //Leave 2mm at the left
        paperdetails.paperheight -
          paperdetails.paper_margin -
          paperdetails.drawnby_box_height -
          paperdetails.owner_box_height -
          textHeight / 6 +
          textHeight +
          1.5
      );

      doc.text(
        htmlToPDFlines(doc, "Erkend Organisme"),
        startx + 2,
        paperdetails.paperheight -
          paperdetails.paper_margin -
          paperdetails.drawnby_box_height -
          paperdetails.owner_box_height -
          textHeight / 6 +
          textHeight +
          1.5
      );

      doc.text(
        htmlToPDFlines(doc, "Plaats van de elektrische installatie"),
        x2 + 2,
        paperdetails.paperheight -
          paperdetails.paper_margin -
          paperdetails.drawnby_box_height -
          paperdetails.owner_box_height -
          textHeight / 6 +
          textHeight +
          1.5
      );

      doc.text(
        htmlToPDFlines(doc, "Installateur"),
        x3 + 2,
        paperdetails.paperheight -
          paperdetails.paper_margin -
          paperdetails.drawnby_box_height -
          paperdetails.owner_box_height -
          textHeight / 6 +
          textHeight +
          1.5
      );

      doc.setFont("helvetica", "normal");

      doc.text(
        htmlToPDFlines(doc, properties.control).slice(0, bodyLines),
        startx + 2 + 3,
        paperdetails.paperheight -
          paperdetails.paper_margin -
          paperdetails.drawnby_box_height -
          paperdetails.owner_box_height -
          textHeight / 6 +
          textHeight * (1 + 1.2) +
          1.5
      );

      doc.text(
        htmlToPDFlines(doc, properties.owner, paperdetails.place_box_width).slice(0, bodyLines),
        x2 + 2 + 3,
        paperdetails.paperheight -
          paperdetails.paper_margin -
          paperdetails.drawnby_box_height -
          paperdetails.owner_box_height -
          textHeight / 6 +
          textHeight * (1 + 1.2) +
          1.5
      );

      doc.text(
        htmlToPDFlines(doc, properties.installer).slice(0, bodyLines),
        x3 + 2 + 3,
        paperdetails.paperheight -
          paperdetails.paper_margin -
          paperdetails.drawnby_box_height -
          paperdetails.owner_box_height -
          textHeight / 6 +
          textHeight * (1 + 1.2) +
          1.5
      );

      let info: string =
        iter < print_table.pages.length
          ? print_table.pages[iter].info || properties.info || ""
          : properties.info || "";

      let infoshorter = info.replace(
        "https://www.eendraadschema.goethals-jacobs.be",
        "eendraadschema"
      );

      doc.text(
        htmlToPDFlines(
          doc,
          infoshorter,
          paperdetails.paperwidth -
            paperdetails.paper_margin -
            startx -
            (x4 - startx)
        ).slice(0, infoLines),
        x4 + 2 + 3,
        paperdetails.paperheight -
          paperdetails.paper_margin -
          paperdetails.drawnby_box_height -
          paperdetails.owner_box_height -
          textHeight / 6 +
          textHeight * (1 + 1.2) +
          1.5
      );

      callback(doc, iter + 1);
    }, offx, offy);
  }

  /**
   * Bepaalt het uitsnijdkader voor een pagina van het eendraadschema: de inhoud plus een kleine marge,
   * met een maximale vergroting van MAX_GROWTH t.o.v. de oorspronkelijke pagina zodat een bijna lege
   * pagina niet extreem uitvergroot wordt. Geeft null terug als uitsnijden niets oplevert.
   */
  function computeCrop(
    bbox: ContentBox | null,
    sizex: number,
    sizey: number,
    canvasx: number,
    canvasy: number
  ): ContentBox | null {
    const MAX_GROWTH = 1.5;
    const MARGIN = 10; // SVG-eenheden rond de inhoud
    if (bbox == null) return null;

    let x0 = Math.max(0, bbox.x - MARGIN);
    let y0 = Math.max(0, bbox.y - MARGIN);
    let x1 = Math.min(sizex, bbox.x + bbox.width + MARGIN);
    let y1 = Math.min(sizey, bbox.y + bbox.height + MARGIN);

    const fit = (w: number, h: number) => Math.min(canvasx / w, canvasy / h);
    const fitOrig = fit(sizex, sizey);
    let growth = fit(x1 - x0, y1 - y0) / fitOrig;

    if (growth > MAX_GROWTH) {
      // Kader rond het midden vergroten tot de vergroting MAX_GROWTH is
      const k = growth / MAX_GROWTH;
      const cx = (x0 + x1) / 2;
      const cy = (y0 + y1) / 2;
      const w = Math.min(sizex, (x1 - x0) * k);
      const h = Math.min(sizey, (y1 - y0) * k);
      x0 = Math.min(Math.max(0, cx - w / 2), sizex - w);
      y0 = Math.min(Math.max(0, cy - h / 2), sizey - h);
      x1 = x0 + w;
      y1 = y0 + h;
      growth = fit(w, h) / fitOrig;
    }

    if (growth < 1.02) return null; // de moeite niet
    return { x: x0, y: y0, width: x1 - x0, height: y1 - y0 };
  }

  function cropSVG(svg: string, page: number): string {
    let startx = print_table.pages[page].start;
    let width = print_table.pages[page].stop;
    let starty = print_table.starty;
    let height = print_table.stopy - starty;

    let viewbox = `${startx} ${starty} ${width} ${height}`;

    let outsvg =
      `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" transform="scale(1,1)" style="border:1px solid white" ` +
      `height="${height}" width="${width}" viewBox="${viewbox}">` +
      svg +
      "</svg>";

    return outsvg;
  }

  function nextpage(doc: any, iter = 0) {
    // Check if this is the first page we will print
    let firstpage = false;
    let idx = pages.findIndex((page) => page !== null);
    if (iter === idx) firstpage = true;

    if (iter < print_table.pages.length) {
      if (pages[iter] == null) {
        nextpage(doc, iter + 1);
      } else {
        statuscallback.innerHTML =
          "Pagina " + pages[iter] + " wordt gegenereerd. Even geduld..";

        if (!firstpage) doc.addPage();

        let sizex =
          print_table.pages[pages[iter] - 1].stop -
          print_table.pages[pages[iter] - 1].start;
        let sizey = print_table.stopy - print_table.starty;

        addPage(
          doc,
          cropSVG(svg, pages[iter] - 1),
          sizex,
          sizey,
          nextpage,
          iter,
          true // lege ruimte boven/rechts wegsnijden zodat het schema het blad beter vult
        );
      }
    } else if (iter < pages.length) {
      if (pages[iter] == null) {
        nextpage(doc, iter + 1);
      } else {
        statuscallback.innerHTML =
          "Pagina " + (iter + 1) + " wordt gegenereerd. Even geduld..";

        if (!firstpage) doc.addPage();

        let toprint = sitplanprint.pages[iter - print_table.pages.length];
        addPage(doc, toprint.svg, toprint.sizex, toprint.sizey, nextpage, iter);
      }
    } else {
      save(doc);
    }
  }

  function save(doc: any) {
    doc.save(filename);
    statuscallback.innerHTML =
      "PDF is klaar. Kijk in uw Downloads folder indien deze niet spontaan wordt geopend.";
  }

  statuscallback.innerHTML = "PDF wordt gegenereerd. Even geduld..";
  let doc = init();
  nextpage(doc, 0);
}
