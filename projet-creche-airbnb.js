
/*
 * Calculateur du business plan - Creche et immeuble locatif (Dschang).
 * La structure du batiment (nombre de logements, places creche) est
 * figee ; seules les hypotheses financieres sont modifiables.
 */

const APPARTEMENTS_1_CHAMBRE = 12;
const APPARTEMENTS_2_CHAMBRES = 3;
const TOTAL_APPARTEMENTS = APPARTEMENTS_1_CHAMBRE + APPARTEMENTS_2_CHAMBRES;

const EFFECTIFS_PERSONNEL = {
  educatrices: 3,
  cuisiniere: 1,
  agentEntretien: 1
};

const DEFAULTS = {
  loyer1Chambre: 40000,
  loyer2Chambres: 60000,
  tauxOccupation: 90,
  tarifCreche: 20000,
  capaciteCreche: 36,
  tauxChargesSociales: 10,
  salaires: {
    educatrices: 55000,
    cuisiniere: 45000,
    agentEntretien: 35000
  },
  autresCharges: {
    alimentation: 90000,
    hygiene: 25000,
    materielPedagogique: 20000,
    eauElectricite: 25000,
    entretienReparations: 15000,
    administration: 10000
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
    total += Number(input.value) || 0;
  });

  return total;
}

function recalculate() {
  const loyer1Chambre = Number($("loyer-1-chambre").value) || 0;
  const loyer2Chambres = Number($("loyer-2-chambres").value) || 0;
  const tauxOccupation = Number($("taux-occupation").value) || 0;

  const recette1Chambre = loyer1Chambre * APPARTEMENTS_1_CHAMBRE;
  const recette2Chambres = loyer2Chambres * APPARTEMENTS_2_CHAMBRES;
  const recetteLocativeTotale = recette1Chambre + recette2Chambres;
  const recetteLocativeAjustee =
    recetteLocativeTotale * (tauxOccupation / 100);

  $("recette-1-chambre").textContent = formatMoney(recette1Chambre);
  $("recette-2-chambres").textContent = formatMoney(recette2Chambres);
  $("recette-locative-totale").textContent = formatMoney(
    recetteLocativeTotale
  );
  $("recette-locative-ajustee").textContent = formatMoney(
    recetteLocativeAjustee
  );

  const capaciteCreche = Number($("capacite-creche").value) || 0;

  $("config-badge").textContent =
    `${TOTAL_APPARTEMENTS} logements · ${capaciteCreche} places crèche`;
  $("affectation-creche").textContent = `Crèche de ${capaciteCreche} enfants`;
  $("config-places-creche").innerHTML = `<strong>${capaciteCreche}</strong>`;
  $("label-recette-creche").textContent =
    `Recette crèche (${capaciteCreche} enfants)`;

  $("resume-text").textContent =
    `Immeuble de quatre niveaux à Dschang : un sous-sol dédié à une crèche ` +
    `de ${capaciteCreche} enfants, et trois étages de logements loués ` +
    `(appartements d'une et deux chambres). Deux activités ` +
    `complémentaires : revenus locatifs réguliers et exploitation de la crèche.`;

  const tarifCreche = Number($("tarif-creche").value) || 0;
  const recetteCrecheMensuelle = tarifCreche * capaciteCreche;
  const recetteCrecheAnnuelle = recetteCrecheMensuelle * 12;

  $("recette-creche-mensuelle").textContent = formatMoney(
    recetteCrecheMensuelle
  );
  $("recette-creche-annuelle").textContent = formatMoney(
    recetteCrecheAnnuelle
  );

  const staffMonthly = staffMonthlyTotal();

  $("staff-salaires-total").textContent = formatMoney(staffMonthly);

  const tauxChargesSociales =
    Number($("taux-charges-sociales").value) || 0;
  const chargesSociales = staffMonthly * (tauxChargesSociales / 100);
  const totalPersonnel = staffMonthly + chargesSociales;

  $("staff-total-personnel").textContent = formatMoney(totalPersonnel);

  const autresChargesMensuel = otherChargesMonthlyTotal();

  $("autres-charges-total").textContent = formatMoney(
    autresChargesMensuel
  );

  const totalChargesCrecheMensuel = totalPersonnel + autresChargesMensuel;
  const totalChargesCrecheAnnuel = totalChargesCrecheMensuel * 12;

  $("creche-recettes-mensuel").textContent = formatMoney(
    recetteCrecheMensuelle
  );
  $("creche-recettes-annuel").textContent = formatMoney(
    recetteCrecheAnnuelle
  );
  $("creche-charges-mensuel").textContent = formatMoney(
    totalChargesCrecheMensuel
  );
  $("creche-charges-annuel").textContent = formatMoney(
    totalChargesCrecheAnnuel
  );

  const excedentCrecheMensuel =
    recetteCrecheMensuelle - totalChargesCrecheMensuel;
  const excedentCrecheAnnuel = excedentCrecheMensuel * 12;

  $("creche-excedent-mensuel").textContent = formatMoney(
    excedentCrecheMensuel
  );
  $("creche-excedent-annuel").textContent = formatMoney(
    excedentCrecheAnnuel
  );

  const caPleinMensuel = recetteLocativeTotale + recetteCrecheMensuelle;
  const soldePleinMensuel = caPleinMensuel - totalChargesCrecheMensuel;
  const soldePleinAnnuel = soldePleinMensuel * 12;

  $("ce-ca-plein").textContent = formatMoney(caPleinMensuel);
  $("ce-solde-plein-mensuel").textContent = formatMoney(soldePleinMensuel);
  $("ce-solde-plein-annuel").textContent = formatMoney(soldePleinAnnuel);

  const caAjusteMensuel = recetteLocativeAjustee + recetteCrecheMensuelle;
  const soldeAjusteMensuel = caAjusteMensuel - totalChargesCrecheMensuel;
  const soldeAjusteAnnuel = soldeAjusteMensuel * 12;

  $("ce-scenario-ajuste-label").innerHTML =
    `<strong>Taux d'occupation actuel (${tauxOccupation} %)</strong>`;
  $("ce-ca-ajuste").textContent = formatMoney(caAjusteMensuel);
  $("ce-solde-ajuste-mensuel").textContent = formatMoney(
    soldeAjusteMensuel
  );
  $("ce-solde-ajuste-annuel").textContent = formatMoney(soldeAjusteAnnuel);

  const statusLabel =
    soldeAjusteAnnuel >= 0
      ? "✅ Excédent prévisionnel"
      : "⚠️ Déficit prévisionnel";

  $("result-amount").textContent = formatMoney(soldeAjusteAnnuel);
  $("result-status").textContent = statusLabel;
  $("result-revenue").textContent =
    `Chiffre d'affaires annuel ajusté : ${formatMoney(caAjusteMensuel * 12)}`;
  $("result-charges-total").textContent =
    `Charges de la crèche annuelles : ${formatMoney(totalChargesCrecheAnnuel)}`;
}

function resetDefaults() {
  $("loyer-1-chambre").value = DEFAULTS.loyer1Chambre;
  $("loyer-2-chambres").value = DEFAULTS.loyer2Chambres;
  $("taux-occupation").value = DEFAULTS.tauxOccupation;
  $("tarif-creche").value = DEFAULTS.tarifCreche;
  $("capacite-creche").value = DEFAULTS.capaciteCreche;
  $("taux-charges-sociales").value = DEFAULTS.tauxChargesSociales;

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
    "#loyer-1-chambre, #loyer-2-chambres, #taux-occupation, " +
      "#tarif-creche, #capacite-creche, #taux-charges-sociales, " +
      ".staff-salary-input, .charge-input"
  )
  .forEach((input) => {
    input.addEventListener("input", recalculate);
  });

$("reset-button").addEventListener("click", resetDefaults);

$("export-pdf-button").addEventListener("click", () => {
  window.print();
});

recalculate();
