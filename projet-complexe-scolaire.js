
/*
 * Calculateur du business plan - Complexe scolaire (Dschang).
 * La configuration pedagogique (effectifs, salles) est figee ; seules
 * les hypotheses financieres (tarifs, salaires, charges) sont modifiables.
 */

const NIVEAUX_MATERNELLE = 3;
const NIVEAUX_PRIMAIRE = 6;

const EFFECTIFS_PERSONNEL = {
  enseignantsMaternelle: 6,
  enseignantsPrimaire: 12,
  educatricesCreche: 3,
  directeur: 1,
  secretaire: 1,
  comptable: 1,
  agentsEntretien: 2,
  agentsSecurite: 2
};

const DEFAULTS = {
  tarifCreche: 15000,
  tarifMaternelle: 50000,
  tarifPrimaire: 100000,
  tauxChargesPatronales: 10,
  effectifCreche: 36,
  effectifMaternelleParClasse: 18,
  effectifPrimaireParClasse: 18,
  salaires: {
    enseignantsMaternelle: 60000,
    enseignantsPrimaire: 60000,
    educatricesCreche: 55000,
    directeur: 120000,
    secretaire: 60000,
    comptable: 80000,
    agentsEntretien: 35000,
    agentsSecurite: 40000
  },
  autresCharges: {
    eauElectricite: 100000,
    internetTelephone: 30000,
    materielPedagogique: 50000,
    entretienReparations: 30000,
    hygiene: 30000,
    communication: 30000,
    imprevus: 50000
  }
};

const $ = (id) => document.getElementById(id);

function formatMoney(amount) {
  const number = Math.round(Number(amount) || 0);
  const sign = number < 0 ? "-" : "";

  return (
    sign +
    Math.abs(number)
      .toString()
      .replace(/\B(?=(\d{3})+(?!\d))/g, " ") +
    " FCFA"
  );
}

function getEffectifs() {
  const creche = Number($("effectif-creche").value) || 0;
  const maternelleParClasse =
    Number($("effectif-maternelle-classe").value) || 0;
  const primaireParClasse =
    Number($("effectif-primaire-classe").value) || 0;

  const maternelleFr = maternelleParClasse * NIVEAUX_MATERNELLE;
  const maternelleEn = maternelleParClasse * NIVEAUX_MATERNELLE;
  const maternelleTotal = maternelleFr + maternelleEn;

  const primaireFr = primaireParClasse * NIVEAUX_PRIMAIRE;
  const primaireEn = primaireParClasse * NIVEAUX_PRIMAIRE;
  const primaireTotal = primaireFr + primaireEn;

  return {
    creche,
    maternelleFr,
    maternelleEn,
    maternelleTotal,
    primaireFr,
    primaireEn,
    primaireTotal,
    total: creche + maternelleTotal + primaireTotal
  };
}

function staffMonthlyTotal() {
  let total = 0;

  document.querySelectorAll(".staff-salary-input").forEach((input) => {
    const role = input.dataset.role;
    const effectif = EFFECTIFS_PERSONNEL[role] || 0;
    const salaire = Number(input.value) || 0;
    const rowTotal = salaire * effectif;

    total += rowTotal;

    const cell = document.querySelector(`[data-role-total="${role}"]`);

    if (cell) {
      cell.textContent = formatMoney(rowTotal);
    }
  });

  return total;
}

function otherChargesMonthlyTotal() {
  let total = 0;

  document.querySelectorAll(".charge-input").forEach((input) => {
    const key = input.dataset.key;
    const monthly = Number(input.value) || 0;
    const annual = monthly * 12;

    total += monthly;

    const cell = document.querySelector(`[data-charge-annual="${key}"]`);

    if (cell) {
      cell.textContent = formatMoney(annual);
    }
  });

  return total;
}

function recalculate() {
  const effectifs = getEffectifs();

  $("config-creche-total").textContent = effectifs.creche;
  $("config-maternelle-fr").textContent = effectifs.maternelleFr;
  $("config-maternelle-en").textContent = effectifs.maternelleEn;
  $("config-maternelle-total").textContent = effectifs.maternelleTotal;
  $("config-primaire-fr").textContent = effectifs.primaireFr;
  $("config-primaire-en").textContent = effectifs.primaireEn;
  $("config-primaire-total").textContent = effectifs.primaireTotal;
  $("config-total-all").textContent = effectifs.total;
  $("config-total-badge").textContent = `${effectifs.total} places`;

  $("ca-effectif-creche").textContent = effectifs.creche;
  $("ca-effectif-maternelle").textContent = effectifs.maternelleTotal;
  $("ca-effectif-primaire").textContent = effectifs.primaireTotal;
  $("ca-effectif-total").textContent = effectifs.total;

  const tarifCreche = Number($("tarif-creche").value) || 0;
  const tarifMaternelle = Number($("tarif-maternelle").value) || 0;
  const tarifPrimaire = Number($("tarif-primaire").value) || 0;

  const recetteCreche = tarifCreche * 12 * effectifs.creche;
  const recetteMaternelle = tarifMaternelle * effectifs.maternelleTotal;
  const recettePrimaire = tarifPrimaire * effectifs.primaireTotal;
  const revenuAnnuel = recetteCreche + recetteMaternelle + recettePrimaire;

  $("recette-creche").textContent = formatMoney(recetteCreche);
  $("recette-maternelle").textContent = formatMoney(recetteMaternelle);
  $("recette-primaire").textContent = formatMoney(recettePrimaire);
  $("recette-total").textContent = formatMoney(revenuAnnuel);

  const staffMonthly = staffMonthlyTotal();
  const staffAnnual = staffMonthly * 12;

  $("staff-budget-total").textContent = formatMoney(staffMonthly);

  const tauxCharges = Number($("taux-charges-patronales").value) || 0;
  const patronalesAnnuel = staffAnnual * (tauxCharges / 100);
  const patronalesMensuel = patronalesAnnuel / 12;

  const otherMonthly = otherChargesMonthlyTotal();
  const otherAnnual = otherMonthly * 12;

  $("charges-budget-total-mensuel").textContent = formatMoney(otherMonthly);
  $("charges-budget-total-annuel").textContent = formatMoney(otherAnnual);

  const totalChargesAnnuel = staffAnnual + patronalesAnnuel + otherAnnual;
  const totalChargesMensuel = totalChargesAnnuel / 12;

  const resultatAnnuel = revenuAnnuel - totalChargesAnnuel;
  const resultatMensuel = resultatAnnuel / 12;

  $("ce-ca-mensuel").textContent = formatMoney(revenuAnnuel / 12);
  $("ce-ca-annuel").textContent = formatMoney(revenuAnnuel);
  $("ce-salaires-mensuel").textContent = formatMoney(staffMonthly);
  $("ce-salaires-annuel").textContent = formatMoney(staffAnnual);
  $("ce-patronales-mensuel").textContent = formatMoney(patronalesMensuel);
  $("ce-patronales-annuel").textContent = formatMoney(patronalesAnnuel);
  $("ce-autres-mensuel").textContent = formatMoney(otherMonthly);
  $("ce-autres-annuel").textContent = formatMoney(otherAnnual);
  $("ce-total-mensuel").textContent = formatMoney(totalChargesMensuel);
  $("ce-total-annuel").textContent = formatMoney(totalChargesAnnuel);
  $("ce-resultat-mensuel").textContent = formatMoney(resultatMensuel);
  $("ce-resultat-annuel").textContent = formatMoney(resultatAnnuel);

  const statusLabel =
    resultatAnnuel >= 0
      ? "✅ Excédent prévisionnel"
      : "⚠️ Déficit prévisionnel";

  $("result-amount").textContent = formatMoney(resultatAnnuel);
  $("result-status").textContent = statusLabel;
  $("result-revenue").textContent =
    `Chiffre d'affaires annuel : ${formatMoney(revenuAnnuel)}`;
  $("result-charges-total").textContent =
    `Charges totales annuelles : ${formatMoney(totalChargesAnnuel)}`;
}

function applyScenario(tarifMaternelle, tarifPrimaire) {
  $("tarif-maternelle").value = tarifMaternelle;
  $("tarif-primaire").value = tarifPrimaire;
  recalculate();
}

function resetDefaults() {
  $("tarif-creche").value = DEFAULTS.tarifCreche;
  $("tarif-maternelle").value = DEFAULTS.tarifMaternelle;
  $("tarif-primaire").value = DEFAULTS.tarifPrimaire;
  $("taux-charges-patronales").value = DEFAULTS.tauxChargesPatronales;
  $("effectif-creche").value = DEFAULTS.effectifCreche;
  $("effectif-maternelle-classe").value =
    DEFAULTS.effectifMaternelleParClasse;
  $("effectif-primaire-classe").value = DEFAULTS.effectifPrimaireParClasse;

  document.querySelectorAll(".staff-salary-input").forEach((input) => {
    input.value = DEFAULTS.salaires[input.dataset.role];
  });

  document.querySelectorAll(".charge-input").forEach((input) => {
    input.value = DEFAULTS.autresCharges[input.dataset.key];
  });

  recalculate();
}

document
  .querySelectorAll(
    "#tarif-creche, #tarif-maternelle, #tarif-primaire, " +
      "#taux-charges-patronales, #effectif-creche, " +
      "#effectif-maternelle-classe, #effectif-primaire-classe, " +
      ".staff-salary-input, .charge-input"
  )
  .forEach((input) => {
    input.addEventListener("input", recalculate);
  });

document.querySelectorAll("[data-scenario]").forEach((button) => {
  button.addEventListener("click", () => {
    const [tarifMaternelle, tarifPrimaire] = button.dataset.scenario
      .split(",")
      .map(Number);

    applyScenario(tarifMaternelle, tarifPrimaire);
  });
});

$("reset-button").addEventListener("click", resetDefaults);

$("export-pdf-button").addEventListener("click", () => {
  window.print();
});

recalculate();
