// Remplace les feuilles de style dans les tests : styles.bande vaut « bande »
module.exports = { __esModule: true, default: new Proxy({}, { get: (_, nom) => nom }) };
