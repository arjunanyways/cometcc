// ===== Global state =====
let team1 = '', team2 = '';
let striker = '', nonStriker = '', bowler = '';
let runs = 0, wickets = 0, balls = 0, overs = 0, maxOvers = 2, innings = 1;
let target = null;
let batterScores = [];
let bowlerStats = {};
let allBowlers = [];
let inningsData = []; // store each innings' summary
let commentary = [];
let isSuperOver = false;
let superStage = 0; // used to track super-over progress (1 => first super over innings done)
let matchFinished = false;

const teamForm = document.getElementById('teamForm');
const addBallBtn = document.getElementById('addBall');
const endInningsBtn = document.getElementById('endInnings');
const xmlDataEl = document.getElementById('xmlData');
const matchInfoEl = document.getElementById('matchInfo');
const playerInfoEl = document.getElementById('playerInfo');
const liveScorecardEl = document.getElementById('liveScorecard');
const targetInfoEl = document.getElementById('targetInfo');
const commListEl = document.getElementById('commList');
const downloadXmlBtn = document.getElementById('downloadXml');
const downloadJsonBtn = document.getElementById('downloadJson');
const resetMatchBtn = document.getElementById('resetMatch');
const oversInputEl = document.getElementById('oversInput');

// ===== Start match =====
teamForm.onsubmit = function(e) {
    e.preventDefault();
    team1 = document.getElementById('team1').value.trim();
    team2 = document.getElementById('team2').value.trim();
    striker = document.getElementById('bat1').value.trim();
    nonStriker = document.getElementById('bat2').value.trim();
    bowler = document.getElementById('bowler').value.trim();
    maxOvers = Number(oversInputEl.value) || 2;

    // initial batter and bowler states
    batterScores = [
        { name: striker || 'Striker', runs: 0, balls: 0, status: 'batting' },
        { name: nonStriker || 'Non-Striker', runs: 0, balls: 0, status: 'batting' }
    ];
    bowlerStats = { name: bowler || 'Bowler', balls: 0, runs: 0, wickets: 0 };
    allBowlers = [bowlerStats];
    innings = 1;
    target = null;
    runs = wickets = balls = overs = 0;
    inningsData = [];
    commentary = [];
    isSuperOver = false;
    superStage = 0;
    matchFinished = false;

    document.getElementById('teamForm').style.display = 'none';
    document.getElementById('scoringSection').style.display = 'block';
    matchInfoEl.innerText = `${team1} vs ${team2} — Innings ${innings}`;
    updatePlayerInfo();
    updateLiveScorecard();
    updateTargetUI();
    renderCommentary();
};

// ===== Add ball =====
addBallBtn.onclick = function() {
    if (matchFinished) return;
    let runVal = Number(document.getElementById('runs').value) || 0;
    let wicketVal = document.getElementById('wicket').checked;

    // Validate illegal run values
    if (runVal < 0 || runVal > 6) {
        alert('Enter runs between 0 and 6');
        return;
    }

    // Update score
    runs += runVal;
    balls += 1;

    // Update batter stats (assume batterScores[0] is striker)
    batterScores[0].runs += runVal;
    batterScores[0].balls += 1;

    // Update bowler stats
    bowlerStats.balls += 1;
    bowlerStats.runs += runVal;

    // Commentary for the ball
    let ballComment = `Innings ${innings} — ${overs}.${balls} : ${bowlerStats.name} to ${batterScores[0].name} — ${runVal}${wicketVal ? ', WICKET' : ''}`;
    commentary.unshift(ballComment); // latest first

    // Wicket handling
    if (wicketVal) {
        wickets += 1;
        bowlerStats.wickets += 1;
        batterScores[0].status = 'out';

        // prompt for replacement
        let nextBatterName = prompt("Enter new batter's name:");
        batterScores[0] = { name: nextBatterName || 'New Batter', runs: 0, balls: 0, status: 'batting' };
    }

    // Strike change for odd runs
    if (runVal % 2 === 1) {
        let temp = batterScores[0];
        batterScores[0] = batterScores[1];
        batterScores[1] = temp;
    }

    // Over completion
    if (balls === 6) {
        balls = 0;
        overs += 1;
        // auto-rotation at end of over
        let temp = batterScores[0];
        batterScores[0] = batterScores[1];
        batterScores[1] = temp;
        // ask for new bowler
        let newBowler = prompt("End of over! Enter next bowler's name:");
        bowlerStats = { name: newBowler || 'New Bowler', balls: 0, runs: 0, wickets: 0 };
        allBowlers.push(bowlerStats);
    }

    // Update UI
    updatePlayerInfo();
    updateLiveScorecard();
    renderCommentary();

    // reset inputs
    document.getElementById('wicket').checked = false;
    document.getElementById('runs').value = '';

    // ---- Check for automatic finishing conditions ----
    // If chasing in innings 2 (or 4 in super over), and target is set
    if ((innings === 2 || (isSuperOver && innings === 4)) && target !== null) {
        if (runs >= target) {
            // chasing team won
            let winner = (innings === 2 || innings === 4) ? team2 : team1;
            let losingTeam = (winner === team1) ? team2 : team1;
            // calculate wickets remaining if applicable
            let wicketsRemaining = 10 - wickets;
            let winText;
            if (innings === 2 || innings === 4) {
                winText = `${team2} wins by ${wicketsRemaining} wickets!`;
            } else {
                winText = `${winner} wins!`;
            }
            finalizeMatch(winText);
            return;
        }
    }

    // If overs completed for current innings (and not super over special stage), auto end innings
    if (overs === maxOvers && balls === 0) {
        // if it's innings 2 and not super over, end match automatically (endInnings logic handles winners/ties)
        alert('Maximum overs for this innings reached — ending innings automatically.');
        endCurrentInnings();
    }

};

// ===== End innings button handler =====
endInningsBtn.onclick = function () {
    if (matchFinished) return;
    endCurrentInnings();
};

function endCurrentInnings() {
    // Save summary for current innings
    const inningsSummary = {
        innings,
        teamBatting: (innings === 1 || innings === 3) ? team1 : team2,
        runs,
        wickets,
        oversDisplay: `${overs}.${balls}`,
        batters: JSON.parse(JSON.stringify(batterScores)),
        bowlers: JSON.parse(JSON.stringify(allBowlers))
    };
    inningsData.push(inningsSummary);

    // create XML snippet visible for this innings
    let xml = `
<Innings>
  <Number>${innings}</Number>
  <Team>${inningsSummary.teamBatting}</Team>
  <Runs>${runs}</Runs>
  <Wickets>${wickets}</Wickets>
  <Overs>${overs}.${balls}</Overs>
</Innings>`;
    xmlDataEl.innerText = xml.trim();

    // If this was first innings (or first super-over innings), set target and prepare next innings
    if (!isSuperOver && innings === 1) {
        target = runs + 1;
        alert(`Innings 1 completed! Target for ${team2} = ${target}`);
        // prepare for innings 2
        innings = 2;
        runs = wickets = balls = overs = 0;
        // prompt for batters and bowler for 2nd innings
        let newBat1 = prompt("Enter striker for 2nd innings:");
        let newBat2 = prompt("Enter non-striker for 2nd innings:");
        let newBowler = prompt("Enter opening bowler for 2nd innings:");
        batterScores = [
            { name: newBat1 || "Striker", runs: 0, balls: 0, status: "batting" },
            { name: newBat2 || "Non-Striker", runs: 0, balls: 0, status: "batting" }
        ];
        bowlerStats = { name: newBowler || 'Bowler', balls: 0, runs: 0, wickets: 0 };
        allBowlers = [bowlerStats];
        matchInfoEl.innerText = `${team1} vs ${team2} — Innings ${innings} (Target: ${target})`;
        updatePlayerInfo();
        updateLiveScorecard();
        updateTargetUI();
        renderCommentary();
        return;
    }

    // Super-over handling and tie handling after 2nd innings
    if (!isSuperOver && innings === 2) {
        // Determine immediate winner or tie
        if (runs >= target) {
            // Team2 already overtook target in case user clicked End Innings late
            let winText = `${team2} wins!`;
            finalizeMatch(winText);
            return;
        } else {
            // Compare runs to decide winner or tie
            if (runs === target - 1) {
                // tie
                let wantSuper = confirm('Match tied! Start Super Over? Click OK for yes.');
                if (wantSuper) {
                    // Setup Super Over as innings 3 & 4, each 1 over
                    isSuperOver = true;
                    maxOvers = 1;
                    superStage = 0;
                    innings = 3;
                    runs = wickets = balls = overs = 0;
                    target = null;
                    let newBatA = prompt("Super Over: Striker for team batting first in super over:");
                    let newBatB = prompt("Super Over: Non-striker for team batting first in super over:");
                    let newBowlerS = prompt("Super Over: Bowler for super over first innings:");
                    batterScores = [
                        { name: newBatA || "SupStriker", runs: 0, balls: 0, status: "batting" },
                        { name: newBatB || "SupNon", runs: 0, balls: 0, status: "batting" }
                    ];
                    bowlerStats = { name: newBowlerS || 'SupBowler', balls: 0, runs: 0, wickets: 0 };
                    allBowlers = [bowlerStats];
                    matchInfoEl.innerText = `Super Over — Innings ${innings} (1 over each)`;
                    updatePlayerInfo();
                    updateLiveScorecard();
                    updateTargetUI();
                    renderCommentary();
                    return;
                } else {
                    finalizeMatch('Match Tied!');
                    return;
                }
            } else if (runs < target) {
                // Team1 wins by runs
                let margin = target - 1 - runs;
                finalizeMatch(`${team1} wins by ${margin} runs!`);
                return;
            }
        }
    }

    // Handling for super over innings:
    if (isSuperOver) {
        if (innings === 3) {
            // end of the first super over innings: set target as runs+1 and move to innings 4
            target = runs + 1;
            alert(`Super Over: team batting first set ${runs}. Target for chasing team = ${target}`);
            innings = 4;
            // reset for next super over innings
            runs = wickets = balls = overs = 0;
            // prompt for chasing batters and bowler
            let newBat1 = prompt("Super Over chase: Striker for chasing team:");
            let newBat2 = prompt("Super Over chase: Non-striker for chasing team:");
            let newBowler = prompt("Super Over chase: Bowler for chasing team:");
            batterScores = [
                { name: newBat1 || "ChStriker", runs: 0, balls: 0, status: "batting" },
                { name: newBat2 || "ChNon", runs: 0, balls: 0, status: "batting" }
            ];
            bowlerStats = { name: newBowler || 'ChBowler', balls: 0, runs: 0, wickets: 0 };
            allBowlers = [bowlerStats];
            matchInfoEl.innerText = `Super Over — Innings ${innings} (Chase) (Target: ${target})`;
            updatePlayerInfo();
            updateLiveScorecard();
            updateTargetUI();
            renderCommentary();
            return;
        } else if (innings === 4) {
            // end of super over chase; decide winner
            // compare last innings (index end) runs with target
            if (runs >= target) {
                finalizeMatch(`${team2} wins Super Over!`);
            } else {
                finalizeMatch(`${team1} wins Super Over!`);
            }
            return;
        }
    }

    // Fallback: if reached here and not match finished, move to next innings incrementally (generic)
    innings += 1;
    runs = wickets = balls = overs = 0;
    let nb1 = prompt("Enter striker for next innings:");
    let nb2 = prompt("Enter non-striker for next innings:");
    let nbw = prompt("Enter opening bowler for next innings:");
    batterScores = [
        { name: nb1 || 'Striker', runs: 0, balls: 0, status: 'batting' },
        { name: nb2 || 'Non-Striker', runs: 0, balls: 0, status: 'batting' }
    ];
    bowlerStats = { name: nbw || 'Bowler', balls: 0, runs: 0, wickets: 0 };
    allBowlers = [bowlerStats];
    matchInfoEl.innerText = `${team1} vs ${team2} — Innings ${innings}`;
    updatePlayerInfo();
    updateLiveScorecard();
    updateTargetUI();
    renderCommentary();
}

// ===== Finalize match and show results =====
function finalizeMatch(resultText) {
    matchFinished = true;
    // Add final/closing innings if not already added (ensure current innings summary is present)
    const finalInningsSummary = {
        innings,
        teamBatting: (innings === 1 || innings === 3) ? team1 : team2,
        runs,
        wickets,
        oversDisplay: `${overs}.${balls}`,
        batters: JSON.parse(JSON.stringify(batterScores)),
        bowlers: JSON.parse(JSON.stringify(allBowlers))
    };
    // Add only if not duplicate of last
    const last = inningsData[inningsData.length - 1];
    if (!last || last.innings !== finalInningsSummary.innings) {
        inningsData.push(finalInningsSummary);
    }

    // Build final XML for whole match (both innings + super over if any)
    let matchXml = `<Match>
  <Teams>
    <Team1>${team1}</Team1>
    <Team2>${team2}</Team2>
  </Teams>
  <Result>${resultText}</Result>
  <InningsList>
`;
    inningsData.forEach(i => {
        matchXml += `    <Innings>
      <Number>${i.innings}</Number>
      <Team>${i.teamBatting}</Team>
      <Runs>${i.runs}</Runs>
      <Wickets>${i.wickets}</Wickets>
      <Overs>${i.oversDisplay}</Overs>
    </Innings>\n`;
    });

    matchXml += `  </InningsList>
</Match>`;

    xmlDataEl.innerText = matchXml;
    matchInfoEl.innerText = "RESULT: " + resultText;

    // Disable scoring controls
    addBallBtn.disabled = true;
    endInningsBtn.disabled = true;

    // Update sidebar final card
    updateLiveScorecard();
    updateTargetUI();
    renderCommentary();
}

// ===== UI update helpers =====
function updatePlayerInfo() {
    playerInfoEl.innerHTML =
       `<b>Striker:</b> ${batterScores[0].name} (${batterScores[0].runs} runs, ${batterScores[0].balls} balls)
        <br><b>Non-striker:</b> ${batterScores[1].name} (${batterScores[1].runs} runs, ${batterScores[1].balls} balls)
        <br><b>Bowler:</b> ${bowlerStats.name} (${bowlerStats.balls} balls, ${bowlerStats.runs} runs, ${bowlerStats.wickets} wickets)`;
}

function updateLiveScorecard() {
    let el = document.getElementById('sidebarContent');
    // summary of inningsData
    let inningsHtml = inningsData.map(i => {
        return `<div class="final-scorecard"><b>Innings ${i.innings} — ${i.teamBatting}</b><br>Score: ${i.runs}/${i.wickets} (${i.oversDisplay})</div>`;
    }).join('');

    let currentHtml = `
    <div class="score-total">
        ${team1} <span class="label">vs</span> ${team2}<br>
        <span class="label">Score:</span> ${runs}/${wickets} 
        &nbsp; <span class="label">Overs:</span> ${overs}.${balls}
    </div>
    <div class="score-section">
        <span class="label">Batters:</span> 
        <ul>
            ${batterScores.map(b => `<li><b>${b.name}</b> — ${b.runs} runs (${b.balls} balls) [${b.status}]</li>`).join('')}
        </ul>
    </div>
    <div class="score-section">
        <span class="label">Current Bowler:</span> <b>${bowlerStats.name}</b><br>
        <span class="label">Bowler Stats:</span> ${bowlerStats.balls} balls, ${bowlerStats.runs} runs, ${bowlerStats.wickets} wickets
    </div>
    <div class="score-section">
        <span class="label">All Bowlers:</span>
        <ul>${allBowlers.map(bw =>
            `<li><b>${bw.name}</b>: ${bw.balls} balls, ${bw.runs} runs, ${bw.wickets} wickets</li>`
        ).join('')}</ul>
    </div>
    <hr>
    <div><b>Completed Innings</b>${inningsHtml}</div>
    `;
    el.innerHTML = currentHtml;
}

function updateTargetUI() {
    if (target !== null) {
        targetInfoEl.innerText = `Target: ${target}`;
    } else {
        targetInfoEl.innerText = '-';
    }
}

function renderCommentary() {
    commListEl.innerHTML = commentary.map(c => `<li>${c}</li>`).join('');
}

// ===== Downloads =====
downloadXmlBtn.onclick = function() {
    // use current xmlDataEl text or build final xml if not finished
    let text = xmlDataEl.innerText;
    if (!text) text = '<Match></Match>';
    downloadTextFile(text, `${team1}_vs_${team2}_match.xml`, 'application/xml');
};



function downloadTextFile(text, filename, type) {
    const blob = new Blob([text], { type });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
}

// ===== Reset match =====
resetMatchBtn.onclick = function() {
    if (!confirm('Reset match? All data will be lost.')) return;
    // reset to initial UI
    document.getElementById('teamForm').style.display = 'block';
    document.getElementById('scoringSection').style.display = 'none';
    addBallBtn.disabled = false;
    endInningsBtn.disabled = false;
    xmlDataEl.innerText = '';
    matchInfoEl.innerText = '';
    playerInfoEl.innerHTML = '';
    targetInfoEl.innerText = '-';
    commListEl.innerHTML = '';
    // clear state
    team1 = team2 = striker = nonStriker = bowler = '';
    runs = wickets = balls = overs = 0;
    maxOvers = 2;
    innings = 1;
    target = null;
    batterScores = [];
    bowlerStats = {};
    allBowlers = [];
    inningsData = [];
    commentary = [];
    isSuperOver = false;
    superStage = 0;
    matchFinished = false;
    // reset form fields
    document.getElementById('team1').value = '';
    document.getElementById('team2').value = '';
    document.getElementById('bat1').value = '';
    document.getElementById('bat2').value = '';
    document.getElementById('bowler').value = '';
    oversInputEl.value = 2;
};

// ===== utility: if user closes page or similar, keep safe =====
window.addEventListener('beforeunload', function(e) {
    if (!matchFinished && inningsData.length > 0) {
        e.returnValue = 'Match in progress — are you sure you want to leave?';
    }
});
