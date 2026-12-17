export const handler = async (event: any) => {
  if (event.httpMethod !== 'POST') {
    return { statusCode: 405, body: 'Method Not Allowed' };
  }

  try {
    const {
      managerName,
      directorName,
      clubName = 'the club',
      managedClubs = [],
      seasons = 1,
      matches = 38,
      wins = 19,
      winPct = 50,
      trophies = 0,
      clTrophies = 0,
      managerRep = 50,
      morale = 75
    } = JSON.parse(event.body || '{}');

    const cleanText = (val: unknown, maxLen: number): string =>
      String(val ?? '').replace(/[\r\n]+/g, ' ').trim().slice(0, maxLen);

    const resolvedManager = cleanText(
      (typeof managerName === 'string' && managerName.trim()) ||
      (typeof directorName === 'string' && directorName.trim()) ||
      'The Manager',
      60
    );
    const safeClub = cleanText(clubName, 60) || 'the club';
    const validClubs = Array.isArray(managedClubs)
      ? managedClubs.map((c: unknown) => cleanText(c, 50)).filter(Boolean)
      : [];
    const clubsList = validClubs.length > 0 ? validClubs.slice(0, 3).join(', ') : safeClub;
    const safeSeasons = Math.max(0, Math.min(100, Math.round(Number(seasons) || 0)));
    const safeMatches = Math.max(0, Math.min(5000, Math.round(Number(matches) || 0)));
    const safeWins = Math.max(0, Math.min(5000, Math.round(Number(wins) || 0)));
    const safeWinPct = Math.max(0, Math.min(100, Math.round(Number(winPct) || 0)));
    const safeTrophies = Math.max(0, Math.min(300, Math.round(Number(trophies) || 0)));
    const safeClTrophies = Math.max(0, Math.min(100, Math.round(Number(clTrophies) || 0)));
    const safeRep = Math.max(0, Math.min(100, Math.round(Number(managerRep) || 50)));
    const safeMorale = Math.max(0, Math.min(100, Math.round(Number(morale) || 75)));

    let summary = '';
    if (safeSeasons < 5) {
      summary = `After a mere ${safeSeasons} seasons across clubs like ${clubsList}, ${resolvedManager} packed their bags. A short-lived managerial stint that left fans scratching their heads. Their final days at ${safeClub} were marred by a dressing room morale of ${safeMorale}/100, proving they couldn't handle the heat of top-flight football.\n\nWhether they pursue a career in television punditry or simply fade into obscurity, the streets won't remember this ${safeWinPct}% win rate legacy.`;
    } else if (safeClTrophies >= 3 && safeWinPct > 60) {
      summary = `${resolvedManager} retires as an undisputed legend of the game. Delivering ${safeTrophies} total trophies—including an incredible ${safeClTrophies} Champions League titles—they built an absolute dynasty. Finishing at ${safeClub} with a ${safeWinPct}% win rate and a peak manager reputation of ${safeRep}/100, their name will be sung in the terraces for decades.\n\nLeaving behind a pristine dressing room atmosphere (Morale: ${safeMorale}/100), the tactical genius steps away at the absolute pinnacle of world football. Pundits and fans alike agree: we may never see a maestro like ${resolvedManager} again.`;
    } else if (safeTrophies >= 10) {
      summary = `A glittering, silverware-laden career comes to an end! ${resolvedManager} steps down after ${safeSeasons} grueling seasons, having collected an impressive ${safeTrophies} pieces of silverware. They depart ${safeClub} leaving behind a rock-solid legacy and a dressing room morale of ${safeMorale}/100.\n\nWhile they had their critics over the years, a ${safeWinPct}% career win rate speaks for itself. ${resolvedManager} leaves the dugout with their head held high and a well-deserved reputation of ${safeRep}/100.`;
    } else if (safeWinPct >= 50) {
      summary = `A highly respectable managerial run concludes. Over ${safeSeasons} seasons and ${safeMatches} matches, ${resolvedManager} secured ${safeWins} victories (${safeWinPct}% win rate). While they may not have shattered every historical record, their steady hand at ${safeClub} leaves the club in a respectable position.\n\nThey walk away with ${safeTrophies} trophies in the cabinet and a dressing room morale sitting at ${safeMorale}/100. ${resolvedManager} will be remembered as a pragmatic, dependable manager who always put the club first.`;
    } else {
      summary = `It was a bumpy, turbulent ride. ${resolvedManager} closes out a ${safeSeasons}-season career with a somewhat challenging ${safeWinPct}% win rate. Despite the struggles and only ${safeTrophies} trophies to show for it, the rollercoaster journey across clubs like ${clubsList} won't be easily forgotten.\n\nWalking out of the ${safeClub} facilities for the final time, the dressing room morale lingers at ${safeMorale}/100. It wasn't always pretty, but ${resolvedManager} undeniably brought drama to the touchline.`;
    }

    return {
      statusCode: 200,
      headers: {
        'Content-Type': 'application/json',
        'Access-Control-Allow-Origin': '*'
      },
      body: JSON.stringify({ text: summary })
    };
  } catch (error: any) {
    return {
      statusCode: 500,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ error: 'Failed to generate summary' })
    };
  }
};
