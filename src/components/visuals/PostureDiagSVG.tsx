import React from 'react';

export const PostureDiagSVG: React.FC = () => {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
      {/* Diagram 1: 90° Hammer Finger vs Flat Finger */}
      <div className="rounded-xl bg-[#10161F] border border-[#243040] p-4">
        <div className="text-sm font-semibold text-[#F4F1EA] mb-2">
          Dedo em martelo (90°) vs. dedo deitado
        </div>
        <svg viewBox="0 0 320 140" className="w-full h-auto block" role="img" aria-label="Comparação de curvatura do dedo">
          {/* LEFT: Good 90° */}
          <rect x="10" y="92" width="135" height="22" rx="4" fill="#1B2431" stroke="#334155" />
          <line x1="18" y1="88" x2="138" y2="88" stroke="#F4F1EA" strokeWidth="2.5" />
          <line x1="18" y1="98" x2="138" y2="98" stroke="#64748B" strokeWidth="1.5" />
          {/* Curved finger */}
          <path d="M 38 30 Q 65 20 82 48 L 86 85" fill="none" stroke="#34D399" strokeWidth="12" strokeLinecap="round" />
          <circle cx="86" cy="86" r="4.5" fill="#34D399" />
          <text x="77" y="132" textAnchor="middle" fill="#34D399" fontSize="11" fontWeight="600">
            CERTO · ponta a 90°
          </text>

          {/* RIGHT: Bad flat */}
          <rect x="175" y="92" width="135" height="22" rx="4" fill="#1B2431" stroke="#334155" />
          <line x1="183" y1="88" x2="303" y2="88" stroke="#F4F1EA" strokeWidth="2.5" />
          <line x1="183" y1="98" x2="303" y2="98" stroke="#64748B" strokeWidth="1.5" />
          {/* Collapsed finger */}
          <path d="M 196 68 L 240 82 L 285 88" fill="none" stroke="#F87171" strokeWidth="12" strokeLinecap="round" />
          <text x="242" y="132" textAnchor="middle" fill="#F87171" fontSize="11" fontWeight="600">
            EVITE · abafa vizinha
          </text>
        </svg>
        <p className="mt-2 text-xs text-[#9BA6B2] leading-relaxed">
          Pressione com a ponta bem próxima ao traste (nunca em cima do metal). Cotovelo levemente recolhido ao corpo e polegar centralizado atrás do dedo médio.
        </p>
      </div>

      {/* Diagram 2: Bico de Pato (Barre leverage) vs Bico de Papagaio */}
      <div className="rounded-xl bg-[#10161F] border border-[#243040] p-4">
        <div className="text-sm font-semibold text-[#F4F1EA] mb-2">
          Pestana: “bico de pato” vs. “bico de papagaio”
        </div>
        <svg viewBox="0 0 320 144" className="w-full h-auto block" role="img" aria-label="Comparação de postura da pestana">
          {/* GOOD: flat outer bone edge behind fret */}
          <rect x="20" y="72" width="120" height="32" rx="10" fill="#1B2431" stroke="#334155" />
          <rect x="52" y="24" width="14" height="58" rx="6" fill="#34D399" />
          <rect x="66" y="104" width="24" height="12" rx="5" fill="#9BA6B2" />
          <line x1="72" y1="22" x2="72" y2="76" stroke="#FF8A00" strokeWidth="2.5" strokeDasharray="3 2" />
          <text x="77" y="18" textAnchor="start" fill="#FF8A00" fontSize="9" fontWeight="600">
            Traste
          </text>
          <text x="95" y="113" textAnchor="start" fill="#9BA6B2" fontSize="9">
            Polegar
          </text>
          <text x="80" y="136" textAnchor="middle" fill="#34D399" fontSize="11" fontWeight="600">
            CERTO · quina óssea reta
          </text>

          {/* BAD: arched middle */}
          <rect x="180" y="72" width="120" height="32" rx="10" fill="#1B2431" stroke="#334155" />
          <path d="M 222 26 Q 238 50 222 76" fill="none" stroke="#F87171" strokeWidth="14" strokeLinecap="round" />
          <line x1="212" y1="48" x2="228" y2="48" stroke="#FDE68A" strokeWidth="1.5" strokeDasharray="2 2" />
          <text x="208" y="51" textAnchor="end" fill="#FDE68A" fontSize="9" fontWeight="600">
            Vão
          </text>
          <rect x="242" y="104" width="24" height="12" rx="5" fill="#9BA6B2" />
          <text x="240" y="136" textAnchor="middle" fill="#F87171" fontSize="11" fontWeight="600">
            EVITE · vão trasteja cordas
          </text>
        </svg>
        <p className="mt-2 text-xs text-[#9BA6B2] leading-relaxed">
          Role o indicador alguns graus para a lateral externa (quina mais firme) e use o peso do braço para trás — nunca aperte como pinça com o polegar!
        </p>
      </div>

      {/* String-action & nut-height setup card */}
      <div className="sm:col-span-2 rounded-xl bg-[#10161F] border border-[#243040] p-4 text-xs text-[#9BA6B2] leading-relaxed">
        <strong className="text-[#F4F1EA]">Checagem rápida do instrumento (ação das cordas &amp; pestana):</strong>{' '}
        Se o Fá (casa 1) dói mesmo usando a quina lateral, pressione a corda 6 na casa 3 e dê leve batidinha na casa 1 — deve haver apenas uma folga mínima (~0,2–0,4 mm). Cordas altas no nut ou encordoamento 0.12 exigem muito mais força; experimentar um <strong className="text-[#FF8A00]">capotraste na casa 2</strong> ou regulagem com luthier resolve 80% do cansaço inicial.
      </div>
    </div>
  );
};
