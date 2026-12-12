// ============================================================
// DATA FILES (downloaded from Eurostat, last update 15 June 2026)
//
// data/ai_by_size.csv   -> dataset isoc_eb_ai
//   % of enterprises using at least one AI technology (E_AI_TANY)
//   by country, company size and year (2021, 2023, 2024, 2025)
//
// data/ai_by_sector.csv -> dataset isoc_eb_ain2
//   % of enterprises using at least 1, 2 or 3 AI technologies
//   (E_AI_TANY, E_AI_TGE2, E_AI_TGE3) by country and sector, 2025
//
// Useful columns: size_emp, nace_r2, indic_is, geo, TIME_PERIOD, OBS_VALUE
// ============================================================

const countryNames = {
  EU27_2020: "EU-27", BE: "Belgium", BG: "Bulgaria", CZ: "Czechia", DK: "Denmark", DE: "Germany",
  EE: "Estonia", IE: "Ireland", EL: "Greece", ES: "Spain", FR: "France", HR: "Croatia", IT: "Italy",
  CY: "Cyprus", LV: "Latvia", LT: "Lithuania", LU: "Luxembourg", HU: "Hungary", MT: "Malta",
  NL: "Netherlands", AT: "Austria", PL: "Poland", PT: "Portugal", RO: "Romania", SI: "Slovenia",
  SK: "Slovakia", FI: "Finland", SE: "Sweden"
};

const sectorNames = {
  C: "Manufacturing",
  D_E: "Energy & water",
  F: "Construction",
  G: "Trade",
  H: "Transport & storage",
  I: "Accommodation & food",
  J: "Information & communication",
  L: "Real estate",
  M: "Professional & scientific",
  N: "Administrative & support",
  "C10-S951_X_K": "All sectors"
};

// ============================================================
// COLORS
// ============================================================
const mainColor = "#3274b8";      // blue: main bars
const highlightColor = "#f28e2b"; // orange: EU-27 average
const lightColor = "#9ecae1";     // light blue
const darkColor = "#08519c";      // dark blue
const greyColor = "#cccccc";      // "no AI" / empty

// ============================================================
// LOAD THE CSV FILES, THEN DRAW THE CHARTS
// ============================================================
Promise.all([
  d3.csv("data/ai_by_size.csv"),
  d3.csv("data/ai_by_sector.csv"),
  d3.csv("data/ai_barriers.csv"),
  d3.json("data/europe.geojson")
]).then(([sizeRows, sectorRows, barrierRows, europe]) => {

  // convert the values to numbers (empty value = data not available)
  sizeRows.forEach(d => d.value = d.OBS_VALUE === "" ? null : +d.OBS_VALUE);
  sectorRows.forEach(d => d.value = d.OBS_VALUE === "" ? null : +d.OBS_VALUE);

  // small helper: find one value in the size dataset
  function getSizeValue(geo, size, year) {
    const row = sizeRows.find(d => d.geo === geo && d.size_emp === size && d.TIME_PERIOD === year);
    return row ? row.value : null;
  }

  // small helper: find one value in the sector dataset
  function getSectorValue(geo, sector, indicator) {
    const row = sectorRows.find(d => d.geo === geo && d.nace_r2 === sector && d.indic_is === indicator);
    return row ? row.value : null;
  }

  // ---------- Chart 1: all companies (10+ employees), 2025, sorted ----------
  const countryData = sizeRows
    .filter(d => d.size_emp === "GE10" && d.TIME_PERIOD === "2025")
    .map(d => ({ geo: d.geo, country: countryNames[d.geo], value: d.value }))
    .sort((a, b) => b.value - a.value);

  // ---------- Chart 2: small / medium / large, selected countries, 2025 ----------
  const selectedCountries = ["EU27_2020", "DK", "FI", "DE", "FR", "IT", "ES", "RO"];
  const sizeData = selectedCountries.map(geo => ({
    country: countryNames[geo],
    small: getSizeValue(geo, "10-49", "2025"),
    medium: getSizeValue(geo, "50-249", "2025"),
    large: getSizeValue(geo, "GE250", "2025")
  }));

  // ---------- Chart 3: country x sector, 2025 (same order as chart 1) ----------
  const sectorCodes = ["C", "D_E", "F", "G", "H", "I", "J", "L", "M", "N"];
  const heatmapData = [];
  countryData.forEach(c => {
    sectorCodes.forEach(code => {
      heatmapData.push({
        country: c.country,
        sector: sectorNames[code],
        value: getSectorValue(c.geo, code, "E_AI_TANY")
      });
    });
  });

  // ---------- Chart 4: number of AI technologies by sector, EU-27, 2025 ----------
  // "at least 1" - "at least 2" = exactly 1 technology, and so on
  const techData = sectorCodes.concat(["C10-S951_X_K"]).map(code => {
    const atLeast1 = getSectorValue("EU27_2020", code, "E_AI_TANY");
    const atLeast2 = getSectorValue("EU27_2020", code, "E_AI_TGE2");
    const atLeast3 = getSectorValue("EU27_2020", code, "E_AI_TGE3");
    return {
      sector: sectorNames[code],
      none: 100 - atLeast1,
      one: atLeast1 - atLeast2,
      two: atLeast2 - atLeast3,
      three: atLeast3
    };
  }).sort((a, b) => b.none - a.none);

  // ---------- Chart 5: EU-27 over the years ----------
  const yearData = ["2021", "2023", "2024", "2025"].map(year => ({
    year: year,
    value: getSizeValue("EU27_2020", "GE10", year)
  }));

  // ---------- Chart 6: reasons for not using AI, Italy vs EU-27, 2025 ----------
  const barrierNames = {
    E_AI_BLE: "Lack of expertise",
    E_AI_BLEG: "Unclear legal consequences",
    E_AI_BCDP: "Data protection & privacy concerns",
    E_AI_BDDT: "Data not available or poor quality",
    E_AI_BINC: "Not compatible with existing systems",
    E_AI_BCST: "Costs too high",
    E_AI_BEC: "Ethical concerns",
    E_AI_BNU: "AI not useful for the company"
  };
  const barriersData = Object.keys(barrierNames).map(code => ({
    reason: barrierNames[code],
    italy: +barrierRows.find(d => d.indic_is === code && d.geo === "IT").OBS_VALUE,
    eu: +barrierRows.find(d => d.indic_is === code && d.geo === "EU27_2020").OBS_VALUE
  })).sort((a, b) => b.eu - a.eu);

  // ---------- Section 3: data for the time and distribution charts ----------
  const years = ["2021", "2023", "2024", "2025"];
  const memberStates = Object.keys(countryNames).filter(geo => geo !== "EU27_2020");

  // Chart 7: one series per country (all companies, 10+ employees)
  const lineData = Object.keys(countryNames).map(geo => ({
    geo: geo,
    country: countryNames[geo],
    values: years.map(year => ({ year: +year, value: getSizeValue(geo, "GE10", year) }))
  }));

  // Chart 8: the 27 countries for each company size, 2025
  const boxSizes = [
    { code: "10-49", label: "Small (10–49)" },
    { code: "50-249", label: "Medium (50–249)" },
    { code: "GE250", label: "Large (250+)" }
  ];
  const boxData = boxSizes.map(s => ({
    label: s.label,
    values: memberStates.map(geo => ({ geo: geo, country: countryNames[geo], value: getSizeValue(geo, s.code, "2025") }))
  }));

  // Chart 9: the 27 countries for each year
  const ridgeData = years.map(year => ({
    year: year,
    values: memberStates.map(geo => ({ country: countryNames[geo], value: getSizeValue(geo, "GE10", year) }))
  }));

  drawBarChart(countryData);
  drawBarriersChart(barriersData);
  drawGroupedBarChart(sizeData);
  drawHeatmap(heatmapData, countryData.map(d => d.country), sectorCodes.map(c => sectorNames[c]));
  drawStackedChart(techData);
  drawWaffleChart(yearData);
  drawLineChart(lineData);
  drawBoxplot(boxData);
  drawRidgeline(ridgeData);

  // Chart 10: map, value of every EU country for every year
  const mapValues = {};
  years.forEach(year => {
    mapValues[year] = {};
    memberStates.forEach(geo => mapValues[year][geo] = getSizeValue(geo, "GE10", year));
  });
  drawMap(europe, mapValues, years, memberStates);
});

// ============================================================
// TOOLTIP (shared by all charts)
// ============================================================
const tooltip = d3.select("#tooltip");

function showTooltip(event, html) {
  tooltip.style("opacity", 1)
    .html(html)
    .style("left", (event.pageX + 12) + "px")
    .style("top", (event.pageY + 12) + "px");
}

function hideTooltip() {
  tooltip.style("opacity", 0);
}

// ============================================================
// CHART 1 - BAR CHART
// ============================================================
function drawBarChart(data) {
  const margin = { top: 30, right: 40, bottom: 10, left: 100 };
  const width = 800 - margin.left - margin.right;
  const height = 560 - margin.top - margin.bottom;

  const svg = d3.select("#bar-chart")
    .append("svg")
    .attr("viewBox", "0 0 800 560")
    .append("g")
    .attr("transform", `translate(${margin.left},${margin.top})`);

  const x = d3.scaleLinear().domain([0, 45]).range([0, width]);
  const y = d3.scaleBand().domain(data.map(d => d.country)).range([0, height]).padding(0.2);

  svg.append("g").call(d3.axisTop(x).tickFormat(d => d + "%"));
  svg.append("g").call(d3.axisLeft(y));

  svg.selectAll("rect")
    .data(data)
    .join("rect")
    .attr("x", 0)
    .attr("y", d => y(d.country))
    .attr("width", d => x(d.value))
    .attr("height", y.bandwidth())
    .attr("fill", d => d.country === "EU-27" ? highlightColor : mainColor)
    .on("mousemove", (event, d) => showTooltip(event, `<b>${d.country}</b><br>${d.value.toFixed(1)}% of enterprises use AI`))
    .on("mouseout", hideTooltip);

  // value labels
  svg.selectAll(".label")
    .data(data)
    .join("text")
    .attr("class", "label")
    .attr("x", d => x(d.value) + 4)
    .attr("y", d => y(d.country) + y.bandwidth() / 2 + 4)
    .text(d => d.value.toFixed(1));
}

// ============================================================
// CHART 2 - GROUPED BAR CHART
// ============================================================
function drawGroupedBarChart(data) {
  const margin = { top: 20, right: 10, bottom: 40, left: 50 };
  const width = 800 - margin.left - margin.right;
  const height = 400 - margin.top - margin.bottom;

  const sizes = ["small", "medium", "large"];
  const color = d3.scaleOrdinal().domain(sizes).range([lightColor, mainColor, darkColor]);
  const sizeNames = { small: "Small (10–49)", medium: "Medium (50–249)", large: "Large (250+)" };

  const svg = d3.select("#grouped-chart")
    .append("svg")
    .attr("viewBox", "0 0 800 400")
    .append("g")
    .attr("transform", `translate(${margin.left},${margin.top})`);

  const x0 = d3.scaleBand().domain(data.map(d => d.country)).range([0, width]).padding(0.2);
  const x1 = d3.scaleBand().domain(sizes).range([0, x0.bandwidth()]).padding(0.05);
  const y = d3.scaleLinear().domain([0, 100]).range([height, 0]);

  svg.append("g").attr("transform", `translate(0,${height})`).call(d3.axisBottom(x0));
  svg.append("g").call(d3.axisLeft(y).tickFormat(d => d + "%"));

  const groups = svg.selectAll(".group")
    .data(data)
    .join("g")
    .attr("transform", d => `translate(${x0(d.country)},0)`);

  groups.selectAll("rect")
    .data(d => sizes.map(size => ({ country: d.country, size: size, value: d[size] })))
    .join("rect")
    .attr("x", d => x1(d.size))
    .attr("y", d => y(d.value))
    .attr("width", x1.bandwidth())
    .attr("height", d => height - y(d.value))
    .attr("fill", d => color(d.size))
    .on("mousemove", (event, d) => showTooltip(event, `<b>${d.country}</b><br>${sizeNames[d.size]}: ${d.value.toFixed(1)}%`))
    .on("mouseout", hideTooltip);

  makeLegend("#grouped-legend", sizes.map(s => sizeNames[s] + " employees"), [lightColor, mainColor, darkColor]);
}

// ============================================================
// CHART 3 - HEATMAP
// ============================================================
function drawHeatmap(cells, countries, sectors) {
  const margin = { top: 130, right: 120, bottom: 10, left: 100 };
  const width = 900 - margin.left - margin.right;
  const height = 760 - margin.top - margin.bottom;

  const svg = d3.select("#heatmap")
    .append("svg")
    .attr("viewBox", "0 0 900 760")
    .append("g")
    .attr("transform", `translate(${margin.left},${margin.top})`);

  const x = d3.scaleBand().domain(sectors).range([0, width]).padding(0.05);
  const y = d3.scaleBand().domain(countries).range([0, height]).padding(0.05);
  const color = d3.scaleSequential(d3.interpolateBlues).domain([0, 90]);

  svg.append("g").call(d3.axisLeft(y).tickSize(0));
  svg.append("g").call(d3.axisTop(x).tickSize(0))
    .selectAll("text")
    .attr("transform", "rotate(-40)")
    .style("text-anchor", "start");

  svg.selectAll("rect")
    .data(cells)
    .join("rect")
    .attr("x", d => x(d.sector))
    .attr("y", d => y(d.country))
    .attr("width", x.bandwidth())
    .attr("height", y.bandwidth())
    .attr("fill", d => d.value === null ? "#eeeeee" : color(d.value))
    .on("mousemove", (event, d) => showTooltip(event,
      `<b>${d.country}</b><br>${d.sector}: ${d.value === null ? "not available" : d.value.toFixed(1) + "%"}`))
    .on("mouseout", hideTooltip);

  svg.selectAll(".cell-label")
    .data(cells.filter(d => d.value !== null))
    .join("text")
    .attr("class", "cell-label")
    .attr("x", d => x(d.sector) + x.bandwidth() / 2)
    .attr("y", d => y(d.country) + y.bandwidth() / 2 + 4)
    .attr("text-anchor", "middle")
    .attr("fill", d => textColorOn(color(d.value))) // black or white, whichever is more readable
    .text(d => Math.round(d.value));
}

// ============================================================
// CHART 4 - 100% STACKED BAR CHART
// ============================================================
function drawStackedChart(data) {
  const margin = { top: 30, right: 20, bottom: 10, left: 190 };
  const width = 800 - margin.left - margin.right;
  const height = 380 - margin.top - margin.bottom;

  const keys = ["none", "one", "two", "three"];
  const labels = ["No AI", "1 technology", "2 technologies", "3 or more"];
  const colors = [greyColor, lightColor, mainColor, darkColor];
  const color = d3.scaleOrdinal().domain(keys).range(colors);

  const svg = d3.select("#stacked-chart")
    .append("svg")
    .attr("viewBox", "0 0 800 380")
    .append("g")
    .attr("transform", `translate(${margin.left},${margin.top})`);

  const x = d3.scaleLinear().domain([0, 100]).range([0, width]);
  const y = d3.scaleBand().domain(data.map(d => d.sector)).range([0, height]).padding(0.2);

  svg.append("g").call(d3.axisTop(x).tickFormat(d => d + "%"));
  svg.append("g").call(d3.axisLeft(y));

  const stackedData = d3.stack().keys(keys)(data);

  svg.selectAll(".layer")
    .data(stackedData)
    .join("g")
    .attr("fill", d => color(d.key))
    .selectAll("rect")
    .data(layer => layer.map(d => ({ key: layer.key, start: d[0], end: d[1], sector: d.data.sector })))
    .join("rect")
    .attr("x", d => x(d.start))
    .attr("y", d => y(d.sector))
    .attr("width", d => x(d.end) - x(d.start))
    .attr("height", y.bandwidth())
    .attr("stroke", "white")
    .on("mousemove", (event, d) => showTooltip(event,
      `<b>${d.sector}</b><br>${labels[keys.indexOf(d.key)]}: ${(d.end - d.start).toFixed(1)}%`))
    .on("mouseout", hideTooltip);

  makeLegend("#stacked-legend", labels, colors);
}

// ============================================================
// CHART 5 - WAFFLE CHART (one 10x10 grid per year)
// ============================================================
function drawWaffleChart(data) {
  const cellSize = 16;
  const gap = 2;

  data.forEach(d => {
    const filled = Math.round(d.value); // out of 100 squares

    const box = d3.select("#waffle-chart").append("div").attr("class", "waffle");
    const svg = box.append("svg").attr("viewBox", "0 0 178 178");

    svg.selectAll("rect")
      .data(d3.range(100))
      .join("rect")
      .attr("x", i => (i % 10) * (cellSize + gap))
      .attr("y", i => (9 - Math.floor(i / 10)) * (cellSize + gap)) // fill from the bottom
      .attr("width", cellSize)
      .attr("height", cellSize)
      .attr("rx", 2)
      .attr("fill", i => i < filled ? mainColor : greyColor)
      .on("mousemove", event => showTooltip(event, `<b>${d.year}</b><br>about ${filled} out of 100 enterprises use AI`))
      .on("mouseout", hideTooltip);

    box.append("p").attr("class", "waffle-value").text(d.value.toFixed(1) + "%");
    box.append("p").text(d.year);
  });

  makeLegend("#waffle-legend", ["Uses AI", "Does not use AI"], [mainColor, greyColor]);
}

// ============================================================
// CHART 6 - BARRIERS (horizontal grouped bar chart, Italy vs EU-27)
// ============================================================
function drawBarriersChart(data) {
  const margin = { top: 30, right: 40, bottom: 10, left: 230 };
  const width = 800 - margin.left - margin.right;
  const height = 420 - margin.top - margin.bottom;

  const keys = ["italy", "eu"];
  const names = { italy: "Italy", eu: "EU-27" };
  const color = d3.scaleOrdinal().domain(keys).range([mainColor, highlightColor]);

  const svg = d3.select("#barriers-chart")
    .append("svg")
    .attr("viewBox", "0 0 800 420")
    .append("g")
    .attr("transform", `translate(${margin.left},${margin.top})`);

  const x = d3.scaleLinear().domain([0, 80]).range([0, width]);
  const y0 = d3.scaleBand().domain(data.map(d => d.reason)).range([0, height]).padding(0.25);
  const y1 = d3.scaleBand().domain(keys).range([0, y0.bandwidth()]).padding(0.05);

  svg.append("g").call(d3.axisTop(x).tickFormat(d => d + "%"));
  svg.append("g").call(d3.axisLeft(y0));

  const groups = svg.selectAll(".group")
    .data(data)
    .join("g")
    .attr("transform", d => `translate(0,${y0(d.reason)})`);

  groups.selectAll("rect")
    .data(d => keys.map(key => ({ reason: d.reason, key: key, value: d[key] })))
    .join("rect")
    .attr("x", 0)
    .attr("y", d => y1(d.key))
    .attr("width", d => x(d.value))
    .attr("height", y1.bandwidth())
    .attr("fill", d => color(d.key))
    .on("mousemove", (event, d) => showTooltip(event, `<b>${d.reason}</b><br>${names[d.key]}: ${d.value.toFixed(1)}%`))
    .on("mouseout", hideTooltip);

  groups.selectAll(".label")
    .data(d => keys.map(key => ({ key: key, value: d[key] })))
    .join("text")
    .attr("class", "label")
    .attr("x", d => x(d.value) + 4)
    .attr("y", d => y1(d.key) + y1.bandwidth() / 2 + 4)
    .text(d => Math.round(d.value));

  makeLegend("#barriers-legend", ["Italy", "EU-27"], [mainColor, highlightColor]);
}

// ============================================================
// CHART 7 - LINE CHART (one line per country, 2021-2025)
// ============================================================
function drawLineChart(data) {
  const margin = { top: 20, right: 110, bottom: 30, left: 50 };
  const width = 800 - margin.left - margin.right;
  const height = 420 - margin.top - margin.bottom;

  const root = d3.select("#line-chart")
    .append("svg")
    .attr("viewBox", "0 0 800 420");
  const svg = root.append("g")
    .attr("transform", `translate(${margin.left},${margin.top})`);

  const x = d3.scaleLinear().domain([2021, 2025]).range([0, width]);
  const y = d3.scaleLinear().domain([0, 45]).range([height, 0]);

  // grey band for the missing year
  svg.append("rect")
    .attr("class", "no-data-band")
    .attr("x", x(2021.6))
    .attr("width", x(2022.4) - x(2021.6))
    .attr("y", 0)
    .attr("height", height);
  svg.append("text")
    .attr("class", "no-data-label")
    .attr("x", x(2022))
    .attr("y", 14)
    .attr("text-anchor", "middle")
    .text("no data 2022");

  svg.append("g").attr("transform", `translate(0,${height})`)
    .call(d3.axisBottom(x).tickValues([2021, 2023, 2024, 2025]).tickFormat(d3.format("d")));
  svg.append("g").call(d3.axisLeft(y).tickFormat(d => d + "%"));

  const line = d3.line().x(d => x(d.year)).y(d => y(d.value));

  // draw the grey countries first, then the EU and Italy on top
  const order = d => d.geo === "IT" ? 2 : d.geo === "EU27_2020" ? 1 : 0;
  const sorted = data.slice().sort((a, b) => order(a) - order(b));

  const series = svg.selectAll(".series")
    .data(sorted)
    .join("g")
    .attr("class", d => "series" + (d.geo === "IT" ? " italy" : d.geo === "EU27_2020" ? " eu" : ""));

  // dotted segment 2021-2023 (no survey in 2022), solid line 2023-2025
  series.append("path")
    .attr("class", "country-line gap")
    .attr("d", d => line(d.values.slice(0, 2)));
  series.append("path")
    .attr("class", "country-line")
    .attr("d", d => line(d.values.slice(1)));

  // points for the EU and Italy (and for the country under the mouse)
  series.selectAll(".point")
    .data(d => d.values)
    .join("circle")
    .attr("class", "point")
    .attr("cx", d => x(d.year))
    .attr("cy", d => y(d.value))
    .attr("r", 4);

  // labels at the end of a few lines
  const labelled = { EU27_2020: "EU-27", IT: "Italy", DK: "Denmark", RO: "Romania" };
  const endLabels = svg.selectAll(".end-label")
    .data(data.filter(d => labelled[d.geo]))
    .join("text")
    .attr("class", d => "end-label" + (d.geo === "IT" ? " italy" : d.geo === "EU27_2020" ? " eu" : ""))
    .attr("x", x(2025) + 8)
    .attr("y", d => y(d.values[3].value) + 4)
    .text(d => labelled[d.geo]);

  // name of the country under the mouse, at the end of its line
  const hoverLabel = svg.append("text")
    .attr("class", "hover-label")
    .attr("x", x(2025) + 8);

  // value of a series at any point in time (straight line between two surveys)
  function valueAt(d, year) {
    const v = d.values;
    for (let i = 0; i < v.length - 1; i++) {
      if (year <= v[i + 1].year) {
        const t = (year - v[i].year) / (v[i + 1].year - v[i].year);
        return v[i].value + t * (v[i + 1].value - v[i].value);
      }
    }
    return v[v.length - 1].value;
  }

  // invisible rectangle over the chart: the mouse highlights the closest line
  svg.append("rect")
    .attr("class", "hover-area")
    .attr("width", width)
    .attr("height", height)
    .on("mousemove", function (event) {
      const [mx, my] = d3.pointer(event);
      const year = Math.max(2021, Math.min(2025, x.invert(mx)));
      const closest = d3.least(data, d => Math.abs(y(valueAt(d, year)) - my));

      root.classed("hovering", true);
      series.classed("active", d => d === closest);
      series.filter(d => d === closest).raise();
      endLabels.classed("hidden", d => d === closest);
      hoverLabel
        .attr("y", y(closest.values[3].value) + 4)
        .text(closest.country);

      showTooltip(event, `<b>${closest.country}</b><br>` +
        closest.values.map(v => `${v.year}: ${v.value.toFixed(1)}%`).join("<br>"));
    })
    .on("mouseleave", () => {
      root.classed("hovering", false);
      series.classed("active", false);
      endLabels.classed("hidden", false);
      hoverLabel.text("");
      hideTooltip();
    });

  makeLegend("#line-legend", ["Italy", "EU-27", "Other EU countries"], [mainColor, highlightColor, "#c8c8c8"]);
}

// ============================================================
// CHART 8 - BOXPLOT + JITTER (27 countries by company size, 2025)
// ============================================================
function drawBoxplot(data) {
  const margin = { top: 20, right: 20, bottom: 40, left: 50 };
  const width = 800 - margin.left - margin.right;
  const height = 440 - margin.top - margin.bottom;

  const svg = d3.select("#boxplot-chart")
    .append("svg")
    .attr("viewBox", "0 0 800 440")
    .append("g")
    .attr("transform", `translate(${margin.left},${margin.top})`);

  const x = d3.scaleBand().domain(data.map(d => d.label)).range([0, width]).padding(0.25);
  const y = d3.scaleLinear().domain([0, 85]).range([height, 0]);

  svg.append("g").attr("transform", `translate(0,${height})`).call(d3.axisBottom(x));
  svg.append("g").call(d3.axisLeft(y).tickFormat(d => d + "%"));

  const boxWidth = x.bandwidth() * 0.45;
  const random = d3.randomUniform.source(d3.randomLcg(42))(-1, 1); // same jitter at every reload
  const highlighted = { DK: "Denmark", RO: "Romania" };

  data.forEach(group => {
    const values = group.values.map(d => d.value).sort(d3.ascending);
    const stats = {
      min: values[0],
      q1: d3.quantile(values, 0.25),
      median: d3.quantile(values, 0.5),
      q3: d3.quantile(values, 0.75),
      max: values[values.length - 1]
    };
    const center = x(group.label) + x.bandwidth() / 2;
    const left = center - boxWidth / 2;
    const right = center + boxWidth / 2;
    const g = svg.append("g");

    // whisker from the lowest to the highest country
    g.append("line")
      .attr("class", "whisker")
      .attr("x1", center).attr("x2", center)
      .attr("y1", y(stats.min)).attr("y2", y(stats.max));
    [stats.min, stats.max].forEach(v => {
      g.append("line")
        .attr("class", "whisker")
        .attr("x1", center - boxWidth / 4).attr("x2", center + boxWidth / 4)
        .attr("y1", y(v)).attr("y2", y(v));
    });

    // box from the first to the third quartile
    g.append("rect")
      .attr("class", "box")
      .attr("x", left)
      .attr("width", boxWidth)
      .attr("y", y(stats.q3))
      .attr("height", y(stats.q1) - y(stats.q3))
      .on("mousemove", event => showTooltip(event,
        `<b>${group.label}</b><br>Highest country: ${stats.max.toFixed(1)}%<br>Third quartile: ${stats.q3.toFixed(1)}%<br>` +
        `Median country: ${stats.median.toFixed(1)}%<br>First quartile: ${stats.q1.toFixed(1)}%<br>` +
        `Lowest country: ${stats.min.toFixed(1)}%`))
      .on("mouseout", hideTooltip);

    // median of the 27 countries (black line)
    g.append("line")
      .attr("class", "median-line")
      .attr("x1", left).attr("x2", right)
      .attr("y1", y(stats.median)).attr("y2", y(stats.median));
    g.append("text")
      .attr("class", "stat-label")
      .attr("x", left - 8)
      .attr("y", y(stats.median) + 4)
      .attr("text-anchor", "end")
      .text(`median ${stats.median.toFixed(1)}%`);

    // one dot per country; the highlighted countries are drawn last, on top
    const dots = group.values.slice().sort((a, b) => !!highlighted[a.geo] - !!highlighted[b.geo]);
    g.selectAll(".dot")
      .data(dots)
      .join("circle")
      .attr("class", d => "dot" + (d.geo === "DK" ? " denmark" : d.geo === "RO" ? " romania" : ""))
      .attr("cx", d => highlighted[d.geo] ? center : center + random() * boxWidth * 0.4)
      .attr("cy", d => y(d.value))
      .attr("r", d => highlighted[d.geo] ? 7 : 4.5)
      .on("mousemove", (event, d) => showTooltip(event, `<b>${d.country}</b><br>${group.label}: ${d.value.toFixed(1)}%`))
      .on("mouseout", hideTooltip);
  });

  // legend
  const legend = d3.select("#boxplot-legend");
  [["Denmark", "legend-color denmark"], ["Romania", "legend-color romania"], ["Other EU countries", "legend-color other"]]
    .forEach(([label, cls]) => {
      const item = legend.append("span").attr("class", "legend-item");
      item.append("span").attr("class", cls);
      item.append("span").text(label);
    });
}

// ============================================================
// CHART 9 - RIDGELINE PLOT (distribution of the countries, by year)
// ============================================================
function drawRidgeline(data) {
  const margin = { top: 30, right: 40, bottom: 75, left: 120 };
  const width = 800 - margin.left - margin.right;
  const rowHeight = 110;
  const height = rowHeight * data.length;

  const svg = d3.select("#ridgeline-chart")
    .append("svg")
    .attr("viewBox", `0 0 800 ${height + margin.top + margin.bottom}`)
    .append("g")
    .attr("transform", `translate(${margin.left},${margin.top})`);

  const x = d3.scaleLinear().domain([0, 45]).range([0, width]);

  // vertical grid: a line every 5%, darker every 10%
  svg.append("g")
    .attr("class", "grid")
    .selectAll("line")
    .data(d3.range(0, 46, 5))
    .join("line")
    .attr("class", d => d % 10 === 0 ? "major" : "minor")
    .attr("x1", d => x(d)).attr("x2", d => x(d))
    .attr("y1", -10).attr("y2", height + 14);

  // the same axis on top and at the bottom, so it is readable from every row
  const axisFormat = d => d + "%";
  svg.append("g")
    .attr("class", "ridge-axis")
    .attr("transform", `translate(0,${height + 14})`)
    .call(d3.axisBottom(x).tickValues(d3.range(0, 46, 5)).tickFormat(axisFormat).tickSize(6));
  svg.append("g")
    .attr("class", "ridge-axis")
    .attr("transform", "translate(0,-10)")
    .call(d3.axisTop(x).tickValues(d3.range(0, 46, 10)).tickFormat(axisFormat).tickSize(4));

  svg.append("text")
    .attr("class", "axis-title")
    .attr("x", width / 2)
    .attr("y", height + 60)
    .attr("text-anchor", "middle")
    .text("Share of enterprises using AI in each country (%)");

  // kernel density estimate with a Gaussian kernel
  const bandwidth = 3;
  const kernel = u => Math.exp(-0.5 * u * u) / Math.sqrt(2 * Math.PI);
  const points = d3.range(0, 45.5, 0.5);
  data.forEach(d => {
    const values = d.values.map(v => v.value).sort(d3.ascending);
    d.density = points.map(p => [p, d3.mean(values, v => kernel((p - v) / bandwidth)) / bandwidth]);
    d.median = d3.quantile(values, 0.5);
    d.q1 = d3.quantile(values, 0.25);
    d.q3 = d3.quantile(values, 0.75);
    d.lowest = d3.least(d.values, v => v.value);
    d.highest = d3.greatest(d.values, v => v.value);
  });

  // same height scale for all years, so the curves can be compared; no overlap between rows
  const maxDensity = d3.max(data, d => d3.max(d.density, p => p[1]));
  const h = d3.scaleLinear().domain([0, maxDensity]).range([0, rowHeight - 40]);

  const area = d3.area()
    .curve(d3.curveBasis)
    .x(p => x(p[0]))
    .y0(0)
    .y1(p => -h(p[1]));

  const rows = svg.selectAll(".ridge-row")
    .data(data)
    .join("g")
    .attr("transform", (d, i) => `translate(0,${(i + 1) * rowHeight - 22})`);

  rows.append("path")
    .attr("class", d => "ridge y" + d.year)
    .attr("d", d => area(d.density))
    .on("mousemove", (event, d) => showTooltip(event,
      `<b>${d.year}</b><br>Median country: ${d.median.toFixed(1)}%<br>` +
      `Middle half of the countries: ${d.q1.toFixed(1)}% – ${d.q3.toFixed(1)}%`))
    .on("mouseout", hideTooltip);

  rows.append("line")
    .attr("class", "ridge-baseline")
    .attr("x1", 0).attr("x2", width);

  // median of the countries
  rows.append("line")
    .attr("class", "ridge-median")
    .attr("x1", d => x(d.median)).attr("x2", d => x(d.median))
    .attr("y1", 0).attr("y2", d => -h(d.density[Math.round(d.median * 2)][1]));

  // one small tick for each country
  rows.selectAll(".ridge-tick")
    .data(d => d.values.map(v => ({ year: d.year, country: v.country, value: v.value })))
    .join("line")
    .attr("class", "ridge-tick")
    .attr("x1", v => x(v.value)).attr("x2", v => x(v.value))
    .attr("y1", 1).attr("y2", 11)
    .on("mousemove", (event, v) => showTooltip(event, `<b>${v.country}</b><br>${v.year}: ${v.value.toFixed(1)}%`))
    .on("mouseout", hideTooltip);

  // name of the lowest and the highest country, centred under their tick
  rows.append("text")
    .attr("class", "extreme-label")
    .attr("x", d => x(d.lowest.value))
    .attr("y", 24)
    .attr("text-anchor", "middle")
    .text(d => `${d.lowest.country} ${d.lowest.value.toFixed(1)}%`);
  rows.append("text")
    .attr("class", "extreme-label")
    .attr("x", d => x(d.highest.value))
    .attr("y", 24)
    .attr("text-anchor", "middle")
    .text(d => `${d.highest.country} ${d.highest.value.toFixed(1)}%`);

  // year and median on the left
  rows.append("text")
    .attr("class", "ridge-year")
    .attr("x", -14)
    .attr("y", -24)
    .attr("text-anchor", "end")
    .text(d => d.year);
  rows.append("text")
    .attr("class", "ridge-stat")
    .attr("x", -14)
    .attr("y", -6)
    .attr("text-anchor", "end")
    .text(d => `median ${d.median.toFixed(1)}%`);

  // legend
  const legend = d3.select("#ridgeline-legend");
  [["legend-line dashed", "Median country"], ["legend-tick", "One country"]]
    .forEach(([cls, label]) => {
      const item = legend.append("span").attr("class", "legend-item");
      item.append("span").attr("class", cls);
      item.append("span").text(label);
    });
}

// ============================================================
// CHART 10 - CHOROPLETH MAP (Lambert azimuthal equal-area projection)
// ============================================================
function drawMap(europe, values, years, memberStates) {
  const width = 800;
  const height = 715; // extra space at the bottom for the Malta inset

  const svg = d3.select("#map-chart")
    .append("svg")
    .attr("viewBox", `0 0 ${width} ${height}`);

  // Lambert azimuthal equal-area centred on Europe (10°E, 52°N): the projection used by
  // Eurostat (EPSG:3035). It keeps areas in proportion, which matters in a choropleth.
  const isMember = f => memberStates.includes(dataCode(f));
  const projection = d3.geoAzimuthalEqualArea()
    .rotate([-10, -52])
    .fitExtent([[10, 10], [width - 10, 630]],
      { type: "FeatureCollection", features: europe.features.filter(isMember) })
    .clipExtent([[0, 0], [width, height]]);
  const path = d3.geoPath(projection);

  // classes of 5 points (wider at the top), the same for every year so the years can be compared
  const thresholds = [5, 10, 15, 20, 30];
  const color = d3.scaleThreshold()
    .domain(thresholds)
    .range(["#c6dbef", "#9ecae1", "#6baed6", "#4292c6", "#2171b5", "#084594"]);

  // Åland belongs to Finland
  function dataCode(f) {
    return f.properties.id === "AX" ? "FI" : f.properties.id;
  }

  // graticule (lines of latitude and longitude) to show the projection
  svg.append("path")
    .attr("class", "graticule")
    .attr("d", path(d3.geoGraticule().step([10, 10])()));

  const countries = svg.append("g")
    .selectAll("path")
    .data(europe.features)
    .join("path")
    .attr("class", d => "country" + (isMember(d) ? " member" : " non-member"))
    .attr("d", path);

  // Malta is too small to see: a ring marks where it is and an inset shows it enlarged,
  // with the same projection, so its real shape is kept
  const malta = europe.features.find(f => f.properties.id === "MT");
  const [mx, my] = path.centroid(malta);
  const box = { x: mx - 45, y: 650, w: 90, h: 58 };

  svg.append("circle")
    .attr("class", "malta-ring")
    .attr("cx", mx)
    .attr("cy", my)
    .attr("r", 8);
  svg.append("line")
    .attr("class", "inset-line")
    .attr("x1", mx).attr("y1", my + 8)
    .attr("x2", mx).attr("y2", box.y);
  svg.append("rect")
    .attr("class", "inset-box")
    .attr("x", box.x).attr("y", box.y)
    .attr("width", box.w).attr("height", box.h);
  svg.append("text")
    .attr("class", "inset-label")
    .attr("x", box.x + 6)
    .attr("y", box.y + 13)
    .text("Malta (enlarged)");

  const insetProjection = d3.geoAzimuthalEqualArea()
    .rotate([-10, -52])
    .fitExtent([[box.x + 10, box.y + 18], [box.x + box.w - 10, box.y + box.h - 6]], malta);
  const maltaInset = svg.append("path")
    .datum(malta)
    .attr("class", "country member malta-inset")
    .attr("d", d3.geoPath(insetProjection));

  // outline of the country under the mouse, drawn on top of all the borders
  const hoverOutline = svg.append("path")
    .attr("class", "hover-outline");

  function highlight(code) {
    const parts = europe.features.filter(f => dataCode(f) === code);
    hoverOutline.attr("d", path({ type: "FeatureCollection", features: parts }));
    maltaInset.classed("hovered", code === "MT");
  }

  function clearHighlight() {
    hoverOutline.attr("d", null);
    maltaInset.classed("hovered", false);
  }

  let currentYear = years[years.length - 1];

  function update(year) {
    currentYear = year;
    const ranking = memberStates.slice().sort((a, b) => values[year][b] - values[year][a]);
    svg.selectAll(".member")
      .attr("fill", d => color(values[year][dataCode(d)]));

    svg.selectAll(".member")
      .on("mousemove", (event, d) => {
        const code = dataCode(d);
        highlight(code);
        const name = code === "FI" ? "Finland" : d.properties.name;
        showTooltip(event, `<b>${name}</b><br>${year}: ${values[year][code].toFixed(1)}%<br>` +
          `Rank ${ranking.indexOf(code) + 1} of 27`);
      })
      .on("mouseout", () => {
        clearHighlight();
        hideTooltip();
      });

    d3.selectAll(".year-button").classed("selected", function () { return this.dataset.year === year; });
  }

  svg.selectAll(".non-member")
    .on("mousemove", (event, d) => showTooltip(event, `<b>${d.properties.name}</b><br>Not in the EU: no data`))
    .on("mouseout", hideTooltip);

  // buttons to change the year
  const buttons = d3.select("#map-years");
  years.forEach(year => {
    buttons.append("button")
      .attr("class", "year-button")
      .attr("data-year", year)
      .text(year)
      .on("click", () => update(year));
  });

  // legend with the classes
  const legend = d3.select("#map-legend");
  const labels = ["below 5%", "5–10%", "10–15%", "15–20%", "20–30%", "30% or more"];
  labels.forEach((label, i) => {
    const item = legend.append("span").attr("class", "legend-item");
    item.append("span").attr("class", "legend-color map-class c" + i);
    item.append("span").text(label);
  });
  const noData = legend.append("span").attr("class", "legend-item");
  noData.append("span").attr("class", "legend-color map-class no-data");
  noData.append("span").text("Not in the EU");

  update(currentYear);
}

// ============================================================
// TEXT COLOR HELPER (WCAG contrast)
// returns black or white, whichever has the higher contrast
// with the background color (so labels are always readable)
// ============================================================
function luminance(colorString) {
  const c = d3.rgb(colorString);
  const channels = [c.r, c.g, c.b].map(v => {
    v = v / 255;
    return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
}

function contrastRatio(color1, color2) {
  const l1 = luminance(color1);
  const l2 = luminance(color2);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

function textColorOn(background) {
  return contrastRatio(background, "black") >= contrastRatio(background, "white") ? "black" : "white";
}

// ============================================================
// LEGEND HELPER
// ============================================================
function makeLegend(selector, labels, colors) {
  const legend = d3.select(selector);
  labels.forEach((label, i) => {
    const item = legend.append("span").attr("class", "legend-item");
    item.append("span").attr("class", "legend-color").style("background", colors[i]);
    item.append("span").text(label);
  });
}
