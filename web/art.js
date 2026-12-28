// Local inline drawings. No remote images, fonts or icon dependencies.
(function (root) {
  const paths = {
    bowl: "M3 11h18a9.2 9.2 0 0 1-18 0ZM8 21h8M8 7c-2-2 2-2 0-5m5 5c-2-2 2-2 0-5m5 5c-2-2 2-2 0-5",
    book: "M5 4h14v17H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Zm-2 15a2 2 0 0 1 2-2h14M8 8h7m-7 4h4",
    pantry: "M3 7h18v4H3zM5 11v10h14V11M9 15h6M5 7V3h14v4",
    plus: "M12 5v14M5 12h14",
    minus: "M5 12h14",
    x: "M6 6l12 12M6 18 18 6",
    right: "m9 5 7 7-7 7",
    back: "m15 5-7 7 7 7",
    down: "m5 9 7 7 7-7",
    undo: "M4 6v6h6M5 11a8 8 0 1 1 2 7",
    refresh: "M3 4v6h6m12 10v-6h-6M4 9a8.5 8.5 0 0 1 15-3m1 9a8.5 8.5 0 0 1-15 3",
    sun: "M16.5 12a4.5 4.5 0 1 1-9 0 4.5 4.5 0 1 1 9 0ZM12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5",
    moon: "M20.8 14a9 9 0 0 1-11-11A9.3 9.3 0 1 0 20.8 14Z",
    check: "M4 12l5 5L20 6",
    all: "M3 7h4v4H3zm7 0h4v4h-4zm7 0h4v4h-4zM3 17h18",
    dice: "M4 8Q4 4 8 4h8q4 0 4 4v8q0 4-4 4H8q-4 0-4-4ZM8.2 8.2h.3m7 0h.3M12 12h.1m-4 4h.3m7 0h.3",
    heart: "M12 20.3C10.2 18.8 3 14.1 3 8.8a5 5 0 0 1 9-3 5 5 0 0 1 9 3c0 5.3-7.2 10-9 11.5Z",
    food: "M4 3v6q3 4 6 0V3M7 3v18m11 0V3c-4 1-5 11-3 11h3",
    pen: "m4 16 12-12q1-1 2 0l2 2q1 1 0 2L8 20l-5 1Zm10-10 4 4M13 20h8",
    search: "M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0Zm-2 5 6 6",
    gear: "M4 7h10m4 0h2M4 17h2m4 0h10M18 7a2 2 0 1 0-4 0 2 2 0 1 0 4 0ZM10 17a2 2 0 1 0-4 0 2 2 0 1 0 4 0Z",
    pie: "M13 2v9h9a9 9 0 0 0-9-9ZM9 4a9 9 0 1 0 11 11H9Z",
    calendar:
      "M5 5h14q2 0 2 2v12q0 2-2 2H5q-2 0-2-2V7q0-2 2-2ZM7 3v4m10-4v4M3 10h18m-14 4h1m3 0h1m3 0h1M7 17h1m3 0h1",
    file: "M5 20H3V7h7l2 2h9v11h-3M8 16l4-4 4 4m-4-4v10",
    cart: "M2 4h3l2.5 12H18l3-9H6M10 20a1 1 0 1 0-2 0 1 1 0 1 0 2 0Zm9 0a1 1 0 1 0-2 0 1 1 0 1 0 2 0Z",
    leaf: "M20 3C1 4 3 17 7 18c7 4 14 0 13-15ZM3 21 15 9",
    clock: "M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0Zm-9-5v6l3 2",
    info: "M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0ZM12 11v5m0-9v.2",
  };
  function icon(name, size = 20, fill = false) {
    return (
      '<svg aria-hidden="true" class="ic" width="' +
      size +
      '" height="' +
      size +
      '" viewBox="0 0 24 24" fill="' +
      (fill ? "currentColor" : "none") +
      '" stroke="currentColor" stroke-width="' +
      (name === "dice" ? 2 : 1.8) +
      '" stroke-linecap="round" stroke-linejoin="round"><path d="' +
      paths[name] +
      '"/></svg>'
    );
  }
  const sprig =
    '<path d="M50 82Q74 35 116 21" fill="none" stroke="#39634b" stroke-width="3"/><path fill="#307452" d="M78 48Q80 20 110 10Q105 40 78 48M94 34Q120 21 140 36Q114 48 94 34"/><path fill="#72a458" d="M74 53Q37 48 37 20Q70 31 74 53M100 30Q112 4 133 8Q124 26 100 30"/>';
  const dish =
    '<ellipse cx="80" cy="88" rx="69" ry="19" fill="#83aca4" opacity=".27"/><ellipse cx="80" cy="81" rx="68" ry="21" fill="#b7cfc7"/><ellipse cx="80" cy="78" rx="68" ry="21" fill="#f9fcf6"/><ellipse cx="80" cy="78" rx="59" ry="16" fill="#cee6db" stroke="#699b8e" stroke-width="1.1"/>';
  const china =
    '<path d="M30 56Q37 89 64 93L67 99Q80 102 95 99L98 93Q125 87 131 56" fill="#86b3a5"/><path d="M31 55Q39 94 88 93Q112 88 121 56" fill="#f4f9ef"/><path d="M32 60Q69 84 129 60M36 69Q80 91 126 68" fill="none" stroke="#3a8c78" stroke-width="2.3"/><ellipse cx="80.5" cy="55" rx="50.5" ry="14.4" fill="#e0eee0" stroke="#fafbf2" stroke-width="3"/>';
  const cuts =
    '<g fill="#286b4d"><path d="m54 47 10-2 2 3-10 3zm12-14 12 5-2 3-12-5zm8 21 9-4 2 4-8 3zm31-11 9-3 1 4-9 2zm-6 15 10-3 1 4-10 2z"/></g>';
  function roundFruit(x, y, r, c, s) {
    return (
      '<g transform="translate(' +
      x +
      " " +
      y +
      ") scale(" +
      r / 20 +
      ')"><circle r="20" fill="' +
      c +
      '"/><path d="M-17 10Q2 20 16-10Q21-7 19 6Q12 23-6 19Z" fill="' +
      s +
      '"/><path d="M-13 -8q3-6 8-6" fill="none" stroke="#ffecd0" stroke-width="2" stroke-linecap="round"/><g fill="' +
      s +
      '"><circle cx="2" cy="3" r="1.4"/><circle cx="7" cy="-6" r="1.3"/><circle cx="-5" cy="9" r="1.5"/><circle cx="12" cy="1" r="1.2"/><circle cx="-4" cy="-3" r="1.3"/><circle cx="-12" cy="4" r="1.3"/></g></g>'
    );
  }
  const red = (x, y, r) => roundFruit(x, y, r, "#ed654a", "#b63c34");
  const scenes = {
    rice:
      '<path d="M46 58 145 8M49 60l101-39" stroke="#a3653a" stroke-linecap="round" stroke-width="4"/>' +
      china +
      '<path fill="#fefbf0" d="M34 56Q32 44 46 40Q48 31 61 32Q69 17 83 25Q100 20 108 34Q122 33 125 56Q84 75 34 56Z"/><g fill="#f1d593"><ellipse cx="47" cy="53" rx="3" ry="1.6"/><ellipse cx="75" cy="28" rx="3" ry="1.6"/><ellipse cx="95" cy="30" rx="3" ry="1.5"/><ellipse cx="92" cy="58" rx="3" ry="1.6"/></g><ellipse cx="85" cy="44" rx="16" ry="11" fill="#f6aa2f"/><ellipse cx="80" cy="41" rx="8" ry="5" fill="#ffce49"/>' +
      cuts,
    tea:
      '<g fill="none" stroke="#7bb096" stroke-width="2" stroke-linecap="round"><path d="M68 32C53 27 83 21 67 13M83 29C68 20 102 20 88 6"/></g>' +
      dish +
      '<g transform="translate(10 4) scale(.84)">' +
      china +
      '<ellipse cx="80" cy="56" rx="44" ry="10.8" fill="#aac05d"/><path d="M53 56Q65 48 94 54Q72 52 64 60Z" fill="#e4e8a2"/><path d="M87 55Q102 47 105 57Q96 61 87 55" fill="#568746"/></g><path d="M110 88Q136 59 152 74Q136 89 110 88M122 86Q139 81 148 94Q131 97 122 86" fill="#468561"/>',
    lychee:
      sprig +
      dish +
      red(61, 50, 21) +
      red(96, 47, 20) +
      red(43, 71, 17) +
      red(78, 70, 22) +
      red(114, 68, 18) +
      '<path d="M86 67Q91 39 113 46Q130 53 123 68Q103 80 86 67" fill="#fff4d5"/><path d="M62 37Q68 21 83 22L74 37Z" fill="#649951"/>',
    fruit:
      sprig +
      dish +
      roundFruit(65, 58, 29, "#ffb02f", "#e98724") +
      roundFruit(102, 64, 23, "#f9c147", "#eb9229") +
      '<path d="M57 34Q32 6 21 30Q36 45 57 34M92 44Q76 24 62 37Q74 48 92 44" fill="#25704b"/><path d="M64 78Q47 56 22 72Q38 98 64 78" fill="#78a348"/>',
    melon:
      dish +
      '<path d="M18 46 119 21Q131 76 79 86Q29 93 18 46" fill="#368461"/><path d="M22 45 115 22Q123 70 76 79Q37 87 22 45" fill="#e2edb7"/><path d="M24 45 113 22Q118 64 75 74Q38 81 24 45" fill="#f27460"/><path d="m85 84 37-54 19 42q-16 17-56 12" fill="#247753"/><path d="m86 78 36-48 14 36q-22 12-50 12" fill="#fa9174"/><g fill="#563f31"><ellipse cx="48" cy="49" rx="1.8" ry="3"/><ellipse cx="65" cy="59" rx="1.8" ry="3"/><ellipse cx="81" cy="43" rx="1.8" ry="3"/><ellipse cx="96" cy="51" rx="1.8" ry="3"/><ellipse cx="121" cy="58" rx="1.7" ry="3"/></g>',
    greens:
      china +
      '<path d="M47 54Q21 43 28 26Q32 15 43 24Q57 27 59 54M81 55Q62 20 83 16Q105 13 95 38Q110 15 134 25Q136 44 121 53" fill="#31845c"/><path d="M65 60Q48 45 44 31Q43 18 58 14Q74 14 73 26Q85 22 88 31Q92 38 82 58M91 57Q105 26 124 41Q131 57 108 60" fill="#90b947"/><path d="M58 23Q64 44 77 61M90 60 116 43M59 56 36 34" stroke="#f3e8a0" stroke-width="4" stroke-linecap="round" fill="none"/>' +
      red(52, 53, 11) +
      red(92, 51, 10),
    fish:
      sprig +
      dish +
      '<g transform="translate(0 -14)"><path d="M18 75Q66 32 112 69L138 53L129 75L138 93L112 81Q66 111 18 75" fill="#60988c"/><path d="M20 76Q70 59 112 77Q64 101 20 76" fill="#f4e9c4"/><path d="M43 62Q55 76 44 85M60 61l-6 17m24-18-7 17m22-13-7 15" fill="none" stroke="#386250" stroke-width="2.8"/><circle cx="35" cy="72" r="3" fill="#203b32"/></g>' +
      red(107, 79, 8) +
      '<path fill="#80a950" d="M81 80Q74 65 54 75Q53 90 81 80M92 82Q112 76 111 98Q95 96 92 82"/>',
  };
  function art(name) {
    return (
      '<svg class="still" viewBox="0 0 160 112" aria-hidden="true">' +
      (scenes[name] || scenes.rice) +
      "</svg>"
    );
  }
  root.KinArt = { art, icon };
})(typeof globalThis !== "undefined" ? globalThis : this);
