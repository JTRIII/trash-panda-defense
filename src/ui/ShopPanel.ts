import Phaser from 'phaser';
import { BALANCE, DEFENSE_IDS, UPGRADE_IDS, type ShopItemId } from '../config/balance';
import { ICON } from '../assets/AssetLoader';
import { SFX } from '../assets/SynthSounds';
import { GameAudio } from '../services/AudioService';
import { isDefense, Upgrades } from '../systems/Upgrades';
import { Button } from './Button';
import { SHOP_ROW_HEIGHT, ShopRow } from './ShopRow';
import { COLORS } from './theme';

type Tab = 'upgrades' | 'defenses';

/** Remember the last tab between shop visits (feels nicer than always resetting). */
let lastTab: Tab = 'upgrades';

/**
 * The shop's item list with two tabs: UPGRADES (can upgrades) and DEFENSES.
 * Shared by the main-menu shop and the between-wave shop.
 * Call `refresh()` whenever the wallet changes.
 */
export class ShopPanel {
  private rows = new Map<ShopItemId, ShopRow>();
  private tabButtons: Record<Tab, Button>;

  /**
   * @param tabsY      y of the tab buttons; the rows start below them
   * @param onPurchase called after any successful purchase (to refresh wallets etc.)
   */
  constructor(scene: Phaser.Scene, x: number, tabsY: number, onPurchase: (id: ShopItemId) => void) {
    const tabOpts = { width: 300, height: 64, fontSize: 30, color: COLORS.buttonSecondary, shadowColor: COLORS.buttonSecondaryShadow };
    this.tabButtons = {
      upgrades: new Button(scene, x - 160, tabsY, 'UPGRADES', () => this.showTab('upgrades'), tabOpts),
      defenses: new Button(scene, x + 160, tabsY, 'DEFENSES', () => this.showTab('defenses'), tabOpts),
    };

    // Both lists sit in the same spot; only one is shown at a time.
    const firstRowY = tabsY + 95;
    const makeRows = (ids: readonly ShopItemId[]) =>
      ids.forEach((id, i) => {
        const icon = isDefense(id) ? BALANCE.defenses[id].icon : BALANCE.upgrades[id].icon;
        const row = new ShopRow(scene, x, firstRowY + i * SHOP_ROW_HEIGHT, icon, () => {
          if (Upgrades.buy(id)) {
            GameAudio.play(SFX.buy);
            scene.tweens.add({ targets: row, scale: 1.04, duration: 80, yoyo: true });
            onPurchase(id);
          }
        });
        this.rows.set(id, row);
      });
    makeRows(UPGRADE_IDS);
    makeRows(DEFENSE_IDS);

    this.showTab(lastTab);
    this.refresh();
  }

  private showTab(tab: Tab): void {
    lastTab = tab;
    for (const [id, row] of this.rows) row.setShown(isDefense(id) === (tab === 'defenses'));
    // The active tab is bright; the other is faded (but still tappable).
    this.tabButtons.upgrades.setAlpha(tab === 'upgrades' ? 1 : 0.5);
    this.tabButtons.defenses.setAlpha(tab === 'defenses' ? 1 : 0.5);
  }

  refresh(): void {
    for (const [id, row] of this.rows) {
      if (id === 'canTier') {
        this.refreshCanRow(row);
        continue;
      }
      const cfg = isDefense(id) ? BALANCE.defenses[id] : BALANCE.upgrades[id];
      const level = Upgrades.level(id);
      const lv = `Lv ${level}/${cfg.maxLevel}`;
      const unit = Upgrades.effectUnit(id);
      const cost = Upgrades.cost(id);

      const needs = Upgrades.missingRequirement(id);
      if (needs) {
        row.set(cfg.name, `Needs a ${needs} first`, 'LOCKED', false);
      } else if (Upgrades.isMaxed(id)) {
        row.set(cfg.name, `${lv} · ${Upgrades.effectValue(id, level)}${unit}`, 'MAX', false);
      } else if (isDefense(id) && level === 0) {
        // Not built yet: explain what it does.
        row.set(cfg.name, BALANCE.defenses[id].description, `${cost}`, Upgrades.canAfford(cost), ICON.trash);
      } else {
        // e.g. "Lv 2/10 · +30% → +45% trash"  or  "Lv 1/8 · 1.5s → 1.3s reload"
        const from = Upgrades.effectValue(id, level);
        const next = Upgrades.effectValue(id, level + 1);
        row.set(cfg.name, `${lv} · ${from} → ${next}${unit}`, `${cost}`, Upgrades.canAfford(cost), ICON.trash);
      }
    }
  }

  /** The can row works differently: each level is a whole new can (bag → kitchen can → ...). */
  private refreshCanRow(row: ShopRow): void {
    const now = Upgrades.canTier();
    if (Upgrades.isMaxed('canTier')) {
      row.setIcon(now.texture).set(`Can: ${now.name}`, `Best can! ${now.baseHp} base HP`, 'MAX', false);
      return;
    }
    const next = Upgrades.canTier(Upgrades.level('canTier') + 1);
    const cost = Upgrades.cost('canTier');
    row
      .setIcon(next.texture)
      .set(`Can: ${now.name}`, `Next: ${next.name} (${next.baseHp} HP)`, `${cost}`, Upgrades.canAfford(cost), ICON.trash);
  }
}
