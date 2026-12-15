function archiveChanged(message) {
  persist();
  drawMatches();
  update();
  el("eventMessage").textContent = message;
}
el("removeEvent").onclick = () => {
  const event = currentEvent();
  if (
    !event ||
    s.draft ||
    !confirm("刪除「" + event.name + "」？所有對戰會保留在「未分組」。")
  )
    return;
  for (const match of eventMatches(event.id)) match.eventId = null;
  s.events = s.events.filter((e) => e.id !== event.id);
  s.selectedEvent = "";
  closeEventSettings();
  resetMatchContext();
  archiveChanged("賽事已刪除，對戰已移至未分組。");
};
el("reopen").onclick = () => {
  const event = currentEvent();
  if (!event || s.draft) return;
  event.endedAt = null;
  resetMatchContext();
  archiveChanged("賽事已重新開放。");
};
window.archiveActions = function archiveActions(match) {
  const actions = n("div", "", "actions");
  const remove = btn("刪除對戰", () => {
    if (
      !confirm(
        "刪除這場 " +
          scoreMatch(match).join(" : ") +
          " 和所有逐局紀錄？勝率會重新計算。",
      )
    )
      return;
    s.matches = s.matches.filter((m) => m.id !== match.id);
    archiveChanged("對戰已刪除。");
  });
  remove.className = "danger";
  actions.append(
    btn("編輯對戰", () => editMatch(match)),
    remove,
  );
  return actions;
};
function editMatch(original) {
  const match = structuredClone(original);
  const dialog = el("matchEditor"),
    form = n("form", "");
  dialog.replaceChildren(form);
  const title = n("h2", "編輯對戰"),
    issue = n("p", "", "bad");
  issue.setAttribute("role", "alert");
  form.append(title);
  const event = choose(form, "所屬賽事", [
    ["未分組", ""],
    ...s.events.map((e) => [e.name + " · " + displayTime(e.at), e.id]),
  ]);
  event.value = match.eventId || "";
  function field(label, value, parent = form, numeric = false) {
    const wrap = n("label", label),
      input = n("input", "");
    if (numeric) {
      input.type = "number";
      input.required = true;
      input.min = 0;
      input.max = 999;
      input.inputMode = "numeric";
    } else input.maxLength = 36;
    input.value = value ?? "";
    wrap.append(input);
    parent.append(wrap);
    return input;
  }
  const context = n("div", "", "twocol");
  const roundName = field("輪次", match.matchRound, context),
    opponent = field("對手暱稱", match.opponentName, context);
  form.append(context);
  const score = n("strong", "", "score"),
    roundList = n("div", "");
  form.append(score, roundList);
  function preview() {
    score.textContent = scoreMatch(match)
      .map((x) => (Number.isFinite(x) ? x : "—"))
      .join(" : ");
  }
  preview();
  if (match.finalScore) {
    roundList.className = "twocol";
    ["我方", "對手"].forEach((label, index) => {
      const input = field(label, match.finalScore[index], roundList, true);
      input.oninput = () => {
        match.finalScore[index] = input.valueAsNumber;
        preview();
      };
    });
  } else {
    const outcomes = [["平手／重發", "draw"]];
    for (const side of ["home", "away"]) {
      for (const [id, name, points] of finishOptions)
        outcomes.push([
          (side === "home" ? "勝" : "敗") + " · " + name + " +" + points,
          side + "/" + id,
        ]);
      outcomes.push([
        (side === "home" ? "我方" : "對手") + " 判罰得分，重發",
        side + "/penalty",
      ]);
      outcomes.push([
        (side === "home" ? "我方" : "對手") + " 手動得分",
        side + "/manual",
      ]);
    }
    function showRounds() {
      roundList.replaceChildren();
      match.rounds.forEach((r, index) => {
        const row = n("div", "", "roundEdit");
        const own = choose(
          row,
          "第 " + (index + 1) + " 筆 · 我方",
          selectableSlots(match, "home").map((i) => [
            slotLabel(match, "home", i),
            i,
          ]),
        );
        own.value = String(r.home);
        own.onchange = () => (r.home = Number(own.value));
        const result = choose(row, "結果", outcomes);
        result.value =
          r.side === "draw" ? "draw" : r.side + "/" + (r.finish || "manual");
        const opponents = selectableSlots(match, "away");
        if (opponents.length) {
          const away = choose(row, "對手配置", [
            ["未知", -1],
            ...opponents.map((i) => [match.away[i], i]),
          ]);
          away.value = String(r.away);
          away.onchange = () => (r.away = Number(away.value));
        }
        const points = field("手動分數", r.points, row, true);
        points.min = 1;
        points.max = 99;
        points.oninput = () => {
          r.points = points.valueAsNumber;
          preview();
        };
        function visibility() {
          points.disabled = r.finish !== "manual";
          points.parentElement.hidden = points.disabled;
        }
        visibility();
        result.onchange = () => {
          const [side, finish] = result.value.split("/");
          Object.assign(r, {
            side,
            finish: finish || null,
            replay: finish === "penalty",
            points:
              side === "draw"
                ? 0
                : finishOptions.find((x) => x[0] === finish)?.[2] || 1,
          });
          points.value = r.points;
          visibility();
          preview();
        };
        row.append(
          btn("移除此筆", () => {
            match.rounds.splice(index, 1);
            showRounds();
          }),
        );
        roundList.append(row);
      });
      preview();
    }
    showRounds();
    form.append(
      btn("新增一局", () => {
        match.rounds.push({
          home: selectableSlots(match, "home")[0],
          away: -1,
          side: "home",
          finish: "spin",
          points: 1,
        });
        showRounds();
      }),
    );
  }
  const footer = n("div", "", "actions");
  const submit = n("button", "儲存修正", "primary");
  submit.type = "submit";
  footer.append(
    submit,
    btn("取消", () => dialog.close()),
  );
  form.append(issue, footer);
  form.onsubmit = (e) => {
    e.preventDefault();
    try {
      if (match.finalScore) {
        match.outcome = makeFinalScore(
          match.format,
          match.target,
          ...match.finalScore,
        ).outcome;
      } else {
        const checked = { ...match, rounds: [] };
        for (const r of match.rounds)
          addBout(
            checked,
            r.home,
            r.away,
            r.side,
            r.points,
            r.finish,
            r.replay,
          );
        match.outcome = endMatch(checked);
      }
      match.matchRound = roundName.value.trim();
      match.opponentName = opponent.value.trim();
      match.eventId = event.value || null;
      Object.assign(original, match);
      dialog.close();
      archiveChanged("已修正對戰與配置勝率。");
    } catch (error) {
      issue.textContent = error.message;
    }
  };
  dialog.showModal();
}
