// The bundled sample squad (a copy of examples/tuesday-five-a-side.csv, kept
// here because a page opened from disk cannot fetch files next to it).
(function (root) {
  'use strict';
  const F = (root.Futsal = root.Futsal || {});
  F.sampleCSV = [
    'name,rating,position',
    'Avery Stone,8,GK',
    'Blake Okafor,4.5,GK',
    'Casey Moreno,9,ATT',
    'Dana Petrov,7,ATT',
    'Ellis Nakamura,6.5,DEF',
    'Frankie Adeyemi,6,DEF',
    'Gray Lindqvist,5.5,ANY',
    'Harper Silva,5,ANY',
    'Indy Kowalski,4,ATT',
    'Jules Haddad,3.5,DEF',
    'Kit Brennan,7.5,ANY',
    'Lane Osei,3,ANY',
  ].join('\n');
})(globalThis);
