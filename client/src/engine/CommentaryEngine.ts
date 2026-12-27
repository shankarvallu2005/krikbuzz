import type { Ball } from '../types';

export type CommentaryEventKind =
  | 'dot'
  | 'single'
  | 'double'
  | 'triple'
  | 'four'
  | 'six'
  | 'wicket'
  | 'wide'
  | 'noball'
  | 'bye'
  | 'legbye';

export interface GeneratedCommentaryEntry {
  kind: CommentaryEventKind;
  badgeLabel: string;
  mainText: string;
  aiInsight: string | null;
  milestoneLabel: string | null;
  isMajor: boolean;
}

const SHOT_TYPES = [
  'Cover Drive',
  'Pull',
  'Hook',
  'Cut',
  'Sweep',
  'Lofted Drive',
  'Straight Drive',
  'Flick',
  'Late Cut',
  'Square Drive',
  'On Drive',
  'Glance',
] as const;

const LINES = ['Outside Off', 'Off Stump', 'Middle', 'Leg Stump'] as const;
const LENGTHS = ['Yorker', 'Full', 'Good Length', 'Short', 'Back of Length'] as const;
const FIELD_AREAS = [
  'extra cover',
  'deep midwicket',
  'long-on',
  'long-off',
  'third man',
  'fine leg',
  'point',
  'square leg',
  'mid-off',
  'deep cover',
] as const;
const PACES = ['sharp', 'brisk', 'rapid', 'skiddy', 'measured', 'fiery'] as const;

/** Preloaded commentary templates (16+ unique templates per event for authentic variety). */
const TEMPLATES: Record<CommentaryEventKind, readonly string[]> = {
  dot: [
    '{{bowler}} bowls {{length}} on {{line}}, {{batter}} defends solidly.',
    '{{pace}} delivery, {{length}} and {{line}} — {{batter}} leaves it alone.',
    '{{batter}} goes for the {{shotType}} to a {{length}} ball on {{line}}, straight to {{fieldArea}}.',
    'Tight line from {{bowler}}, {{line}} and {{length}}. {{batter}} blocks cleanly.',
    'No run. {{bowler}} hits {{length}} around {{line}}, {{batter}} respects it.',
    'Watchful defense from {{batter}} against a {{pace}} {{length}} ball on {{line}}.',
    '{{batter}} checks the {{shotType}} and finds the fielder at {{fieldArea}}.',
    'Smart bowling by {{bowler}} — {{length}}, {{line}}, forcing {{batter}} onto the back foot.',
    'Beaten! A {{pace}} ball {{length}} on {{line}} whistles past {{batter}}.',
    '{{batter}} guides it toward {{fieldArea}}, but there is no gap for a run.',
    'Solid forward press from {{batter}} off a {{length}} delivery on {{line}}.',
    '{{bowler}} keeps it disciplined on {{line}}. {{batter}} taps it straight back.',
    'Dot ball. {{batter}} tries a {{shotType}} but cannot beat {{fieldArea}}.',
    'Good comeback by {{bowler}}, landing it {{length}} on {{line}}.',
    'Pressure building — {{pace}} ball on {{line}}, neatly dead-batted by {{batter}}.',
    '{{batter}} drops the ball toward {{fieldArea}} and says a loud no.',
  ],
  single: [
    '{{batter}} eases a {{length}} ball on {{line}} to {{fieldArea}} for a single.',
    'Quick single! {{batter}} tucks {{bowler}} toward {{fieldArea}} and rotates the strike.',
    'Smart batting — {{batter}} plays a soft {{shotType}} into {{fieldArea}} for one.',
    '{{bowler}} pitches {{length}} on {{line}}, {{batter}} nudges it past {{fieldArea}} for 1.',
    'Easy rotation of strike as {{batter}} pushes {{length}} on {{line}} to {{fieldArea}}.',
    '{{batter}} works the {{pace}} delivery off {{line}} to {{fieldArea}} for a single.',
    'Crisp {{shotType}} from {{batter}}, fielded cleanly at {{fieldArea}} — just one.',
    'Taken with soft hands to {{fieldArea}}, {{batter}} steals a brisk single off {{bowler}}.',
    '{{bowler}} drifts to {{line}} and {{batter}} calmly flicks a single to {{fieldArea}}.',
    'Sensible cricket. {{batter}} keeps the scoreboard ticking with a single to {{fieldArea}}.',
    'Tapped into the gap at {{fieldArea}} off a {{length}} ball from {{bowler}}.',
    '{{batter}} punches a {{length}} ball on {{line}} toward {{fieldArea}} for one run.',
    'Off the pads to {{fieldArea}}, {{batter}} collects a comfortable single.',
    'Risk-free {{shotType}} by {{batter}} — walks across for a neat single.',
    '{{bowler}} keeps it {{length}}, {{batter}} finds the single wide of {{fieldArea}}.',
    'Alert running between the wickets as {{batter}} gets a single past {{fieldArea}}.',
  ],
  double: [
    'Excellent running! {{batter}} plays a {{shotType}} toward {{fieldArea}} and sprints back for two.',
    '{{bowler}} bowls {{length}} on {{line}}, {{batter}} pierces {{fieldArea}} for a brace.',
    'Two runs! {{batter}} drives {{bowler}} into the deep at {{fieldArea}} and hustles back.',
    'Smart placement into {{fieldArea}} — {{batter}} collects two easy runs off {{bowler}}.',
    '{{batter}} reads the {{pace}} {{length}} delivery early and guides two past {{fieldArea}}.',
    'Good gap found at {{fieldArea}} with a neat {{shotType}} — comfortably two runs.',
    '{{bowler}} slips onto {{line}}, {{batter}} clips it through {{fieldArea}} for two.',
    'Sharp running from {{batter}}, turning one into two past {{fieldArea}}.',
    '{{batter}} times the {{shotType}} nicely into the pocket at {{fieldArea}} for a couple.',
    'Pushed into open space near {{fieldArea}}, {{batter}} picks up two well-run runs.',
    '{{length}} delivery on {{line}} — {{batter}} leans in and collects two.',
    'Good chase in the outfield at {{fieldArea}} keeps {{batter}} down to two.',
    'Two more on the board as {{batter}} threads {{bowler}} past {{fieldArea}}.',
    'Wrists in play! {{batter}} whips {{length}} on {{line}} to {{fieldArea}} for two.',
    'Clean contact off a {{pace}} ball, {{batter}} motors back for the second.',
    '{{batter}} steers {{bowler}} firmly toward {{fieldArea}} and takes two.',
  ],
  triple: [
    'Superb running! {{batter}} threads a {{shotType}} past {{fieldArea}} and pushes for three.',
    'Three runs! {{batter}} hammers a {{length}} ball on {{line}} deep toward {{fieldArea}}.',
    'Terrific effort in the deep saves the boundary, but {{batter}} grabs three.',
    '{{batter}} nails the {{shotType}} off {{bowler}} — massive outfield means three runs.',
    'Brilliant gap found past {{fieldArea}}! {{batter}} races back for the third.',
    '{{bowler}} misses the mark on {{line}}, {{batter}} punches it deep for three.',
    'Great athleticism between the wickets as {{batter}} collects three off {{bowler}}.',
    'The ball slows near the rope at {{fieldArea}} — {{batter}} gladly takes three.',
    'Crisp {{shotType}} to a {{length}} ball on {{line}}, pulled back just short for three.',
    '{{batter}} opens the face neatly past {{fieldArea}} for three valuable runs.',
    'Timed brilliantly against the {{pace}} delivery — stopped at the fence, three runs.',
    '{{batter}} drills {{bowler}} into the wide gap at {{fieldArea}}, coming back for three.',
    'Long chase from {{fieldArea}} ends with a dive, keeping it to three runs.',
    'Placed with surgical precision off {{line}} — {{batter}} walks away with three.',
    'Big outfield pays off! {{batter}} stretches a {{shotType}} into three runs.',
    '{{bowler}} drops {{length}}, {{batter}} clips it wide of {{fieldArea}} for three.',
  ],
  four: [
    'FOUR! Stunning {{shotType}} from {{batter}} — races past {{fieldArea}} to the rope!',
    'FOUR! {{bowler}} goes {{length}} on {{line}} and {{batter}} punishes it through {{fieldArea}}.',
    'FOUR! Pure class! {{batter}} leans into a glorious {{shotType}} off {{bowler}}.',
    'FOUR! Cracked past {{fieldArea}}! Not a soul moved as {{batter}} beat the field.',
    'FOUR! {{batter}} cashes in on a {{length}} delivery on {{line}} — textbook timing.',
    'FOUR! Bisects the gap at {{fieldArea}} with a razor-sharp {{shotType}}!',
    'FOUR! Too much width on {{line}} from {{bowler}}, dispatched mercilessly by {{batter}}.',
    'FOUR! Glorious sound off the bat! {{batter}} finds the boundary at {{fieldArea}}.',
    'FOUR! {{pace}} ball, wrong line — {{batter}} flashes a fierce {{shotType}} to the fence.',
    'FOUR! Threaded like a needle through {{fieldArea}} off a {{length}} delivery.',
    'FOUR! {{batter}} reads {{bowler}} instantly and punches four through {{fieldArea}}.',
    'FOUR! Graceful {{shotType}} from {{batter}}, speeding across the turf to {{fieldArea}}.',
    'FOUR! Short of what {{bowler}} wanted on {{line}}, pulled away sharply by {{batter}}.',
    'FOUR! Effortless boundary! {{batter}} puts away a {{length}} delivery with authority.',
    'FOUR! Placed to perfection past {{fieldArea}} — {{bowler}} watches it hit the cushions.',
    'FOUR! {{batter}} takes control with a blistering {{shotType}} off {{bowler}}!',
  ],
  six: [
    'SIX! MONSTROUS {{shotType}} from {{batter}}! Cleared {{fieldArea}} with ease!',
    'SIX! Gone all the way! {{batter}} launches {{bowler}} way over {{fieldArea}}!',
    'SIX! What a strike! A {{length}} ball on {{line}} disappears into the stands!',
    'SIX! {{batter}} stands tall and deposits {{bowler}} deep beyond {{fieldArea}}!',
    'SIX! Clean as a whistle! The {{shotType}} sails high and handsome over {{fieldArea}}.',
    'SIX! That has been dispatched! {{batter}} sends the {{pace}} delivery into orbit.',
    'SIX! Pure power from {{batter}} — picked the length early and crushed it over {{fieldArea}}.',
    'SIX! Crowd on their feet! {{batter}} climbs into {{bowler}} with a mighty {{shotType}}.',
    'SIX! Effortless extension of the arms and it flies miles past {{fieldArea}}!',
    'SIX! {{bowler}} errs with a {{length}} ball on {{line}} and pays the ultimate price.',
    'SIX! Sounded like a gunshot off the bat of {{batter}} — straight over {{fieldArea}}!',
    'SIX! High, long, and huge! {{batter}} dominates {{bowler}} with that strike.',
    'SIX! Disdainful {{shotType}}! The ball barely stays inside the stadium past {{fieldArea}}.',
    'SIX! {{batter}} swings cleanly through the line and launches it over {{fieldArea}}.',
    'SIX! Instant classic from {{batter}} — right into the crowd beyond {{fieldArea}}!',
    'SIX! No fielders needed for that one! {{batter}} muscles {{bowler}} into the stands.',
  ],
  wicket: [
    'OUT! Huge breakthrough! {{bowler}} strikes with a {{length}} delivery on {{line}} to remove {{batter}}!',
    'WICKET! {{batter}} has to walk back! {{bowler}} wins the battle with a {{pace}} ball.',
    'OUT! Gone! {{batter}} tries the {{shotType}} off {{bowler}} and pays the price.',
    'WICKET! Drama in the middle! {{bowler}} gets the big scalp of {{batter}}.',
    'OUT! What a delivery from {{bowler}} — {{length}} on {{line}}, too good for {{batter}}!',
    'WICKET! The bowler erupts! {{batter}} falls trying to take on {{bowler}}.',
    'OUT! Breakthrough right when needed — {{bowler}} traps {{batter}} with a {{pace}} ball.',
    'WICKET! Mistimed {{shotType}} by {{batter}}, and {{bowler}} takes the prize!',
    'OUT! Smart setup from {{bowler}} on {{line}}, drawing the error from {{batter}}.',
    'WICKET! Silence falls on the batting camp as {{bowler}} dismisses {{batter}}.',
    'OUT! Caught out trying to force the pace against {{bowler}}.',
    'WICKET! Right on the money! {{bowler}} hits {{length}} on {{line}} and {{batter}} departs.',
    'OUT! Game-changing moment as {{bowler}} sends {{batter}} back to the pavilion!',
    'WICKET! Pressure pays off for {{bowler}} — {{batter}} loses focus and is gone.',
    'OUT! Clinical bowling by {{bowler}}! {{batter}} never looked comfortable on that line.',
    'WICKET! Crucial strike! {{batter}} walks off after a sharp dismissal from {{bowler}}.',
  ],
  wide: [
    'Wide! {{bowler}} strays too far outside off, bonus run added.',
    'Called wide — {{bowler}} loses control of the line and has to rebowl.',
    'Wayward from {{bowler}}, drifts beyond {{batter}} and the umpire stretches the arms.',
    'Extra run. {{bowler}} misses the target line outside off against {{batter}}.',
    'Wide ball! Too much width from {{bowler}}, easy let-go for {{batter}}.',
    'Harshly penalized line? No, definitely wide outside off from {{bowler}}.',
    '{{bowler}} pushes this one too wide of {{batter}} — signaled wide.',
    'Drifted down the leg side by {{bowler}}, umpire immediately calls wide.',
    'An extra delivery coming up — {{bowler}} sprays it wide of {{line}}.',
    'Free run to the batting team as {{bowler}} misses the radar.',
    '{{batter}} watches it sail harmlessly past off stump — wide called.',
    'Loose line from {{bowler}} gifts a wide and keeps the over alive.',
    'Out of reach! {{bowler}} tries a {{pace}} variation and sends it wide.',
    'Slight lapse in control from {{bowler}}, wide signaled right away.',
    'Wide! That will frustrate {{bowler}} — has to reload for {{batter}}.',
    'Drifts past the tramline, umpire signals wide.',
  ],
  noball: [
    'NO BALL! {{bowler}} oversteps the crease — free run awarded to the batting side!',
    'No ball called! Costly error by {{bowler}}, {{batter}} gets another crack.',
    'Overstepped! {{bowler}} goes too close to the line and concedes a no ball.',
    'Buzzer sounds — no ball from {{bowler}}! Bonus run and an extra delivery.',
    '{{bowler}} loses discipline at the crease and bowls a no ball to {{batter}}.',
    'Oh no! A no ball right in the middle of the over from {{bowler}}.',
    'Front foot past the line — umpire raises the arm for a no ball.',
    'Unwanted extra from {{bowler}} — no ball gifts momentum to {{batter}}.',
    'Height warning! {{bowler}} bowls above the waist and it is called a no ball.',
    'Costly slip by {{bowler}} — {{batter}} stays at the crease on a no ball.',
    'No ball! Extra pressure back on {{bowler}} to execute the reload.',
    'Umpire signals no ball immediately; runs count plus the penalty.',
    'Sloppy moment from {{bowler}}, giving away an extra delivery via no ball.',
    'No ball — the crowd cheers as {{batter}} keeps strike for the next one.',
    'Foot fault from {{bowler}} adds to the batting total.',
    'No ball called against {{bowler}} after a {{pace}} delivery gone astray.',
  ],
  bye: [
    'Bye! {{batter}} misses the {{length}} ball on {{line}} and steals a quick run.',
    'Past everyone! {{bowler}} beats {{batter}}, and they sneak a bye.',
    'Alert running by {{batter}} turns a swing-and-miss into a bye.',
    'Extras ticking over — {{batter}} gets across as the keeper fumbles a bye.',
    'No bat involved, just smart awareness for a bye off {{bowler}}.',
    'Beaten on the {{shotType}}, but {{batter}} scampers through for a bye.',
    'Ball zips past off stump, collected late — bye taken.',
    '{{bowler}} hits {{line}} and {{length}}, misses bat, ends up a bye.',
    'Opportunistic single off a bye after a sharp {{pace}} delivery.',
    'Miscommunication behind the stumps allows {{batter}} to cross for a bye.',
    'Tidy delivery from {{bowler}} still yields a bye on the scorecard.',
    '{{batter}} watches it skid past and immediately calls for the bye.',
    'Just eludes the keeper’s gloves — a bonus bye added.',
    'Sharp thinking between the wickets yields a cheeky bye.',
    'Deflected off nothing but the pitch bounce — bye credited to extras.',
    'Unlucky for {{bowler}}, a well-bowled ball goes for a bye.',
  ],
  legbye: [
    'Leg bye! Off the pads of {{batter}} toward {{fieldArea}} and they cross.',
    '{{bowler}} hits {{line}}, strikes {{batter}} on the pad — leg bye taken.',
    'Deflected off the thigh pad to {{fieldArea}}, umpire signals leg bye.',
    'Appeal waved away! {{batter}} quickly calls for a leg bye.',
    'Sharp inward movement off {{line}} clips {{batter}}’s pad for a leg bye.',
    'No shot offered? No, clearly played at — runs counted as leg byes.',
    '{{batter}} misses the {{shotType}}, ball rolls off the pad toward {{fieldArea}}.',
    'Smart running off the pads as {{batter}} picks up a leg bye.',
    'Tricky {{length}} ball on {{line}} brushes the pad and drifts for a leg bye.',
    'Umpire taps the knee — leg bye added to the batting total.',
    'Just off the front pad past {{fieldArea}}, {{batter}} takes a leg bye.',
    'Close shave on the pad, but {{batter}} safely takes a leg bye.',
    '{{bowler}} bends one onto {{line}}, ricochets into {{fieldArea}} for a leg bye.',
    'Fortunate deflection keeps the scoreboard moving with a leg bye.',
    'Clips the flap of the pad and rolls safely away — leg bye.',
    'Runs on the board via leg bye after a {{pace}} delivery from {{bowler}}.',
  ],
};

function hashSeq(seq: number, salt: number): number {
  let x = (seq * 2654435761 + salt * 40503) >>> 0;
  x ^= x >>> 13;
  x = Math.imul(x, 1274126177) >>> 0;
  return (x ^ (x >>> 16)) >>> 0;
}

function pick<T>(arr: readonly T[], seed: number): T {
  return arr[seed % arr.length];
}

export function classifyCommentaryKind(ball: Ball): CommentaryEventKind {
  if (ball.wicket) return 'wicket';
  if (ball.extraType === 'wide') return 'wide';
  if (ball.extraType === 'noball') return 'noball';
  if (ball.extraType === 'bye') return 'bye';
  if (ball.extraType === 'legbye') return 'legbye';
  if (ball.runsOffBat === 6) return 'six';
  if (ball.runsOffBat === 4) return 'four';
  if (ball.totalRuns === 0) return 'dot';
  if (ball.totalRuns === 1) return 'single';
  if (ball.totalRuns === 2) return 'double';
  return 'triple';
}

function badgeLabelFor(kind: CommentaryEventKind, ball: Ball): string {
  switch (kind) {
    case 'wicket':
      return 'OUT';
    case 'six':
      return 'SIX';
    case 'four':
      return 'FOUR';
    case 'dot':
      return 'DOT';
    case 'wide':
      return 'WIDE';
    case 'noball':
      return 'NO BALL';
    case 'bye':
      return 'BYE';
    case 'legbye':
      return 'LEG BYE';
    case 'single':
      return '1 RUN';
    case 'double':
      return '2 RUNS';
    case 'triple':
      return `${ball.totalRuns} RUNS`;
  }
}

function fillTemplate(template: string, vars: Record<string, string>): string {
  return template.replace(/\{\{(\w+)\}\}/g, (_, key: string) => vars[key] ?? '');
}

/** Detects whether the server sent a custom AI-enhanced line instead of the basic fallback. */
function isServerAiLine(commentary: string): boolean {
  const trimmed = commentary.trim();
  if (!trimmed) return false;
  // Server deterministic fallback always contains " · " and " overs."
  return !(trimmed.includes(' · ') && trimmed.endsWith('overs.'));
}

function buildOptionalInsight(
  kind: CommentaryEventKind,
  ball: Ball,
  milestoneLabel: string | null,
): string | null {
  if (milestoneLabel) {
    return `${milestoneLabel} — total moves to ${ball.scoreAfter.runs}/${ball.scoreAfter.wickets} in ${ball.scoreAfter.overs} overs.`;
  }
  if (kind === 'four') {
    return `That boundary takes the score to ${ball.scoreAfter.runs}/${ball.scoreAfter.wickets} (RR ${ball.scoreAfter.runRate}).`;
  }
  if (kind === 'six') {
    return `A huge swing in momentum — run rate climbs to ${ball.scoreAfter.runRate} an over.`;
  }
  if (kind === 'wicket') {
    return `Crucial breakthrough! Batting side now ${ball.scoreAfter.runs}/${ball.scoreAfter.wickets} after ${ball.scoreAfter.overs} overs.`;
  }
  return null;
}

/**
 * Generates rich, deterministic, non-repetitive cricket commentary from preloaded
 * templates while seamlessly showcasing grounded AI-enhanced text on major moments.
 */
export function buildCommentaryEntry(
  ball: Ball,
  priorInningsBalls: Ball[] = [],
): GeneratedCommentaryEntry {
  const kind = classifyCommentaryKind(ball);

  // Detect batter 50 / 100 milestone purely from stored prior balls
  let milestoneLabel: string | null = null;
  if (ball.runsOffBat > 0 && priorInningsBalls.length > 0) {
    const prevRuns = priorInningsBalls
      .filter((b) => b.innings === ball.innings && b.batsman === ball.batsman)
      .reduce((sum, b) => sum + b.runsOffBat, 0);
    const nextRuns = prevRuns + ball.runsOffBat;
    if (prevRuns < 100 && nextRuns >= 100) milestoneLabel = `${ball.batsman} reaches 100`;
    else if (prevRuns < 50 && nextRuns >= 50) milestoneLabel = `${ball.batsman} reaches 50`;
  }

  const isMajor =
    kind === 'four' || kind === 'six' || kind === 'wicket' || milestoneLabel !== null;

  let mainText: string;
  if (isMajor && isServerAiLine(ball.commentary)) {
    mainText = ball.commentary.trim();
  } else {
    const list = TEMPLATES[kind];
    const template = pick(list, hashSeq(ball.seq, 1));
    mainText = fillTemplate(template, {
      batter: ball.batsman,
      bowler: ball.bowler,
      shotType: pick(SHOT_TYPES, hashSeq(ball.seq, 2)),
      line: pick(LINES, hashSeq(ball.seq, 3)),
      length: pick(LENGTHS, hashSeq(ball.seq, 4)),
      fieldArea: pick(FIELD_AREAS, hashSeq(ball.seq, 5)),
      pace: pick(PACES, hashSeq(ball.seq, 6)),
    });
  }

  const badgeLabel = milestoneLabel
    ? milestoneLabel.includes('100')
      ? 'HUNDRED'
      : 'FIFTY'
    : badgeLabelFor(kind, ball);

  return {
    kind,
    badgeLabel,
    mainText,
    aiInsight: isMajor ? buildOptionalInsight(kind, ball, milestoneLabel) : null,
    milestoneLabel,
    isMajor,
  };
}
