import React from 'react';
import { ArrowLeft, Check, Coins, Lock } from 'lucide-react';
import { soundEngine } from '../audio/soundEngine';
import { FOOD_CHARACTERS } from '../data/characters';
import { FoodCharacterId, PlayerProgress } from '../types/game';
import { CharacterPreview } from './CharacterPreview';

interface CharacterShopProps {
  progress: PlayerProgress;
  onBack: () => void;
  onBuyCharacter: (id: FoodCharacterId, price: number) => void;
  onSelectCharacter: (id: FoodCharacterId) => void;
}

export const CharacterShop: React.FC<CharacterShopProps> = ({
  progress,
  onBack,
  onBuyCharacter,
  onSelectCharacter,
}) => {
  return (
    <div className="min-h-screen bg-[#070B19] text-slate-100 px-4 sm:px-8 py-6">
      <div className="max-w-6xl mx-auto">
        <header className="flex flex-wrap items-center justify-between gap-4 pb-6 mb-8 border-b border-slate-800">
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                onBack();
              }}
              className="flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-900 border border-slate-700 hover:border-cyan-400/60 text-slate-200 hover:text-white text-sm font-semibold transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Back</span>
            </button>
            <div>
              <h1 className="font-display text-2xl sm:text-3xl font-black text-white">
                Food Racer Shop
              </h1>
              <p className="text-sm text-slate-400">
                {progress.unlockedCharacters.length} of {FOOD_CHARACTERS.length} food characters unlocked
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 px-4 py-2.5 rounded-xl bg-slate-900 border border-amber-500/30 font-mono-num">
            <Coins className="w-5 h-5 text-amber-400" />
            <span className="text-lg font-bold text-white">{progress.coins}</span>
            <span className="text-xs text-slate-400">Coins</span>
          </div>
        </header>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
          {FOOD_CHARACTERS.map((char) => {
            const isUnlocked = progress.unlockedCharacters.includes(char.id);
            const isSelected = progress.selectedCharacter === char.id;
            const canAfford = progress.coins >= char.price;

            return (
              <div
                key={char.id}
                className={`rounded-2xl p-5 flex flex-col justify-between transition-all border ${
                  isSelected
                    ? 'bg-slate-900/95 border-cyan-400 shadow-[0_0_24px_rgba(0,240,255,0.2)]'
                    : 'bg-slate-900/70 border-slate-800 hover:border-slate-600'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <h2 className="font-display text-lg font-bold text-white truncate">
                      {char.name}
                    </h2>
                    <span className="text-xs font-mono-num text-slate-400 shrink-0">
                      {isSelected ? 'Equipped' : isUnlocked ? 'Owned' : `${char.price} Coins`}
                    </span>
                  </div>

                  <div className="my-4 flex items-center justify-center py-3 rounded-xl bg-[#0B1228] border border-slate-800/80">
                    <CharacterPreview character={char} size={86} boosting={isSelected} />
                  </div>

                  <p className="text-xs text-slate-400 leading-relaxed mb-5">
                    {char.tagline}
                  </p>
                </div>

                <div>
                  {isSelected ? (
                    <button
                      type="button"
                      disabled
                      className="w-full py-2.5 px-4 rounded-xl bg-cyan-500/15 border border-cyan-400/50 text-cyan-300 font-semibold text-sm flex items-center justify-center gap-2 cursor-default"
                    >
                      <Check className="w-4 h-4" />
                      <span>Selected</span>
                    </button>
                  ) : isUnlocked ? (
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.playClick();
                        onSelectCharacter(char.id);
                      }}
                      className="w-full py-2.5 px-4 rounded-xl bg-slate-800 hover:bg-cyan-400 hover:text-slate-950 text-white font-semibold text-sm transition-colors cursor-pointer"
                    >
                      Equip Racer
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={!canAfford}
                      onClick={() => {
                        soundEngine.playPurchase();
                        onBuyCharacter(char.id, char.price);
                      }}
                      className={`w-full py-2.5 px-4 rounded-xl font-semibold text-sm flex items-center justify-center gap-2 transition-colors ${
                        canAfford
                          ? 'bg-amber-400 hover:bg-amber-300 text-slate-950 cursor-pointer'
                          : 'bg-slate-800/60 text-slate-500 border border-slate-800 cursor-not-allowed'
                      }`}
                    >
                      {canAfford ? <Coins className="w-4 h-4" /> : <Lock className="w-4 h-4" />}
                      <span>
                        {canAfford ? `Unlock · ${char.price}` : `Need ${char.price} Coins`}
                      </span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
