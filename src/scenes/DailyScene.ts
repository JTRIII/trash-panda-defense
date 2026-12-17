import Phaser from 'phaser';
import { ICON } from '../assets/AssetLoader';
import { MUSIC } from '../assets/MusicTracks';
import { SFX } from '../assets/SynthSounds';
import { BALANCE } from '../config/balance';
import { GAME_HEIGHT, GAME_WIDTH, SCENES } from '../config/gameConfig';
import { GameAudio } from '../services/AudioService';
import { Music } from '../services/MusicService';
import { Dailies, type Reward } from '../systems/Dailies';
import { Button } from '../ui/Button';
import { ShopRow } from '../ui/ShopRow';
import { COLORS, drawBackground, makeText } from '../ui/theme';
import { fadeIn, goToScene } from '../ui/transitions';

const STREAK = BALANCE.dailies.streak;
const BOX = 88;
const BOX_GAP = 6;

/** The picture shown for a reward: its "main" currency. */
function rewardIcon(r: Reward): string {
  if (r.caps) return ICON.cap;
  if (r.marshmallows) return ICON.marshmallow;
  return ICON.trash;
}

/**
 * Daily screen: the 7-day login streak track on top, today's 3 quests below,
 * and a bonus for finishing all three.
 */
export class DailyScene extends Phaser.Scene {
  private streakText!: Phaser.GameObjects.Text;
  private boxes: { bg: Phaser.GameObjects.Graphics; check: Phaser.GameObjects.Text }[] = [];
  private claimButton!: Button;
  private questRows: ShopRow[] = [];
  private bonusRow!: ShopRow;
  private timerText!: Phaser.GameObjects.Text;

  constructor() {
    super(SCENES.daily);
  }

  create(): void {
    const cx = GAME_WIDTH / 2;
    this.boxes = [];
    this.questRows = [];
    drawBackground(this, GAME_WIDTH, GAME_HEIGHT);
    this.add.rectangle(0, 0, GAME_WIDTH, GAME_HEIGHT, 0x0a1420, 0.68).setOrigin(0);

    makeText(this, cx, 95, 'DAILY REWARDS', 68, '#8fd3ff');
    this.streakText = makeText(this, cx, 170, '', 32, COLORS.trash);

    this.createStreakTrack(cx, 275);
    this.claimButton = new Button(this, cx, 410, '', () => this.claimStreak(), {
      width: 440,
      height: 96,
      fontSize: 40,
      color: COLORS.buttonGood,
      shadowColor: COLORS.buttonGoodShadow,
    });

    makeText(this, cx, 500, "TODAY'S QUESTS", 40);
    const each = Dailies.describe(Dailies.questReward()).join(' + ');
    makeText(this, cx, 548, `Each one: +${each}`, 24, COLORS.muted);
    Dailies.quests().forEach((_, i) => {
      this.questRows.push(new ShopRow(this, cx, 620 + i * 112, ICON.gift, () => this.claimQuest(i), {
        buttonColor: COLORS.buttonGood,
        buttonShadow: COLORS.buttonGoodShadow,
      }));
    });
    this.bonusRow = new ShopRow(this, cx, 620 + 3 * 112 + 8, ICON.cap, () => this.claimBonus());
    this.timerText = makeText(this, cx, 1065, '', 26, COLORS.muted);

    new Button(this, cx, 1185, 'BACK', () => goToScene(this, SCENES.menu), {
      width: 440,
      height: 100,
      fontSize: 42,
      color: COLORS.buttonSecondary,
      shadowColor: COLORS.buttonSecondaryShadow,
    });

    this.refresh();
    // Keep the "new quests in ..." countdown ticking.
    this.time.addEvent({ delay: 1000, loop: true, callback: () => this.updateTimer() });
    Music.play(MUSIC.menu);
    fadeIn(this);
  }

  /** Seven little boxes: Day 1 … Day 7, each with its reward. */
  private createStreakTrack(cx: number, y: number): void {
    const total = STREAK.length * BOX + (STREAK.length - 1) * BOX_GAP;
    STREAK.forEach((reward: Reward, i) => {
      const x = cx - total / 2 + BOX / 2 + i * (BOX + BOX_GAP);
      const bg = this.add.graphics({ x, y });
      makeText(this, x, y - 30, `Day ${i + 1}`, 18);
      this.add.image(x, y + 6, rewardIcon(reward)).setDisplaySize(40, 40);
      const amount = reward.caps ?? reward.marshmallows ?? (reward.trash ?? 0) * Dailies.trashUnit();
      makeText(this, x, y + 40, `${amount}`, 18, COLORS.trash);
      const check = makeText(this, x, y + 4, '✓', 56, '#7dff7a').setVisible(false);
      this.boxes.push({ bg, check });
    });
  }

  // ---------------------------------------------------------------------------

  private claimStreak(): void {
    const reward = Dailies.claimStreak();
    if (reward) this.celebrate(this.claimButton.x, this.claimButton.y, reward);
    this.refresh();
  }

  private claimQuest(i: number): void {
    const reward = Dailies.claimQuest(i);
    if (reward) this.celebrate(this.questRows[i].x + 120, this.questRows[i].y, reward);
    this.refresh();
  }

  private claimBonus(): void {
    const reward = Dailies.claimBonus();
    if (reward) this.celebrate(this.bonusRow.x + 120, this.bonusRow.y, reward);
    this.refresh();
  }

  /** Cha-ching and the reward floating up. */
  private celebrate(x: number, y: number, reward: Reward): void {
    GameAudio.play(SFX.buy);
    const t = makeText(this, x, y - 20, Dailies.describe(reward).map((p) => `+${p}`).join('\n'), 34, '#7dff7a');
    this.tweens.add({ targets: t, y: t.y - 110, alpha: 0, delay: 600, duration: 700, onComplete: () => t.destroy() });
  }

  private refresh(): void {
    // Streak track.
    const day = Dailies.streakDay();
    const claimable = Dailies.canClaimStreak();
    const length = Dailies.streakLength();
    this.streakText.setText(length > 0 ? `${length}-day streak! Don't break it!` : 'Come back every day for bigger rewards!');
    this.boxes.forEach(({ bg, check }, i) => {
      const n = i + 1;
      const done = n < day || (n === day && !claimable);
      const isToday = n === day;
      bg.clear();
      bg.fillStyle(isToday ? 0x2f5d3a : 0x000000, isToday ? 0.9 : 0.4);
      bg.fillRoundedRect(-BOX / 2, -BOX / 2 - 12, BOX, BOX + 30, 14);
      if (isToday) {
        bg.lineStyle(4, 0xffd23f);
        bg.strokeRoundedRect(-BOX / 2, -BOX / 2 - 12, BOX, BOX + 30, 14);
      }
      check.setVisible(done);
    });
    this.claimButton.setLabel(claimable ? `CLAIM DAY ${day}` : 'CLAIMED TODAY', claimable ? ICON.gift : null).setEnabled(claimable);

    // Quests.
    Dailies.quests().forEach((q, i) => {
      const row = this.questRows[i];
      if (!row) return;
      const hint = Dailies.hint(q);
      const progress = `${q.progress}/${q.target}${hint ? `  ·  ${hint}` : ''}`;
      if (q.claimed) row.set(Dailies.title(q), 'Done!', 'DONE', false);
      else if (Dailies.isDone(q)) row.set(Dailies.title(q), 'Finished! Grab your reward', 'CLAIM', true);
      else row.set(Dailies.title(q), progress, `${Math.floor((q.progress / q.target) * 100)}%`, false);
    });

    const bonus = Dailies.describe(BALANCE.dailies.bonus).map((p) => `+${p}`).join(' ');
    const done = Dailies.quests().filter((q) => q.claimed).length;
    if (Dailies.canClaimBonus()) this.bonusRow.set('All 3 done!', bonus, 'CLAIM', true);
    else if (done === 3) this.bonusRow.set('All 3 done!', 'See you tomorrow!', 'DONE', false);
    else this.bonusRow.set(`Finish all 3 (${done}/3)`, bonus, 'LOCKED', false);

    this.updateTimer();
  }

  private updateTimer(): void {
    const mins = Math.ceil(Dailies.msUntilTomorrow() / 60000);
    this.timerText.setText(`New quests in ${Math.floor(mins / 60)}h ${mins % 60}m`);
  }
}
