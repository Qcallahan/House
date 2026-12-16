/* Small, original vector illustrations for the three entry points. */
function artwork(kind) {
  const sheet = (x,y,front,edge) => `<rect x="${x}" y="${y+5}" width="114" height="80" rx="10" fill="${edge}"/><rect x="${x}" y="${y}" width="114" height="80" rx="10" fill="${front}"/>`;
  const person = (x,y,color) => `<g transform="translate(${x},${y})"><circle r="18" fill="${color}"/><circle cy="-4" r="5" fill="white"/><path d="M-9 9Q-8-3 0 2 8-3 9 9Q0 15-9 9" fill="white"/></g>`;
  const images = {
    board: `<g transform="translate(6 6)">
      <path d="M23 107 142 50 264 108 146 169Z" fill="#afded3"/>
      <path d="M34 98 146 152 250 99V110L146 164 34 109Z" fill="#358b83"/>
      <path d="M34 98 146 152V164L34 109Z" fill="#1a6969"/>
      <path d="M34 98 139 46 250 99 146 153Z" fill="#fcfffd"/>
      <path d="M43 98 139 51 241 99 146 148Z" fill="#bde8de"/>
      <path d="M43 98 90 75 139 98 92 122Z" fill="#77cec0"/>
      <path d="M43 98V67L139 19V51Z" fill="#3da898"/>
      <path d="M139 19 245 70V102L139 51Z" fill="#6ecabb"/>
      <path d="M34 62 139 10 254 65 245 70 139 19 43 67Z" fill="#f9ffff"/>
      <path d="M34 62 43 67V99L34 94ZM245 70 254 65V97L245 102Z" fill="#1b7d74"/>
      <path d="M87 43 121 59V87L87 71Z" fill="#69c4b7"/>
      <path d="M87 43 96 39 130 55 121 59Z" fill="white"/><path d="M121 59 130 55V83L121 87Z" fill="#288b80"/>
      <path d="M192 51 154 70V100L192 81Z" fill="#278b82"/>
      <path d="M192 51 183 47 145 66 154 70Z" fill="white"/><path d="M145 66 154 70V100L145 96Z" fill="#74d3c7"/>
      <path d="M206 89 236 103 191 126 160 112Z" fill="#5bb4a5"/>
      <path d="M206 83 236 98 191 120 160 106Z" fill="#fff"/><path d="M195 89 225 104 191 120 160 106Z" fill="#f8c76e"/>
      <path d="M54 94 79 82 116 100 92 112Z" fill="#278b82"/><path d="M54 89 79 77 116 95 92 107Z" fill="#fff"/><path d="M64 94 89 82 116 95 92 107Z" fill="#78a6de"/>
      <path d="M88 93 139 118V149L88 124Z" fill="#4eb3a5"/>
      <path d="M88 93 97 88 148 113 139 118Z" fill="white"/><path d="M139 118 148 113V145L139 149Z" fill="#238079"/>
      <ellipse cx="164" cy="65" rx="15" ry="5" fill="#1e736a" opacity=".3"/>
      <path d="M164 68Q140 42 140 29a24 24 0 1 1 48 0Q188 42 164 68" fill="#f58b53"/>
      <circle cx="164" cy="28" r="9" fill="white"/></g>`,
    plan: `<ellipse cx="147" cy="146" rx="103" ry="15" fill="#d1e0fa"/>
      <g transform="rotate(-9 100 90)">${sheet(39,49,'#84a6e6','#5983c6')}
      <rect x="46" y="56" width="100" height="65" rx="6" fill="#f8fbff"/>
      ${person(73,87,'#537cc6')}<path d="M100 81h28M100 92h18" stroke="#a2bcea" stroke-width="6" stroke-linecap="round"/></g>
      <g transform="rotate(8 197 95)">${sheet(146,63,'#597ccd','#315693')}
      <rect x="153" y="70" width="100" height="65" rx="6" fill="white"/>
      ${person(180,101,'#249789')}<path d="M207 95h28M207 106h18" stroke="#8acfc6" stroke-width="6" stroke-linecap="round"/></g>
      <g fill="none" stroke="#294e91" stroke-width="5" stroke-linecap="round" stroke-linejoin="round">
      <path d="M108 30Q168-10 205 45M187 42 206 47 207 27"/> <path d="M132 155Q105 171 72 145M91 143 71 144 76 163"/></g>
      <circle cx="245" cy="128" r="21" fill="#ffb456"/><path d="m235 128 7 7 13-15" stroke="white" stroke-width="5" fill="none" stroke-linejoin="round" stroke-linecap="round"/>`,
    rules: `<ellipse cx="148" cy="153" rx="96" ry="13" fill="#efd9bf"/>
      <g transform="translate(24 -7) rotate(14 131 88)"><rect x="81" y="30" width="111" height="128" rx="12" fill="#c77749"/><rect x="81" y="25" width="111" height="128" rx="12" fill="#f5ab69"/></g>
      <g transform="rotate(-9 131 89)"><rect x="72" y="25" width="116" height="132" rx="12" fill="#d47f48"/><rect x="72" y="20" width="116" height="132" rx="12" fill="#ffbf76"/><rect x="80" y="28" width="100" height="115" rx="8" fill="#fffdfa"/>
      <rect x="104" y="15" width="50" height="21" rx="6" fill="#295467"/><path d="M122 22h14" stroke="white" stroke-linecap="round" stroke-width="4"/>
      ${[59,87,115].map((y,i)=>`<path d="M119 ${y}h37" stroke="#e8d8c6" stroke-width="7" stroke-linecap="round"/><rect x="93" y="${y-8}" width="17" height="17" rx="5" fill="${i===2?'#f8dfab':'#7bc9b3'}"/><path d="M97 ${y}l3 3 6-7" stroke="white" stroke-width="2.8" fill="none"/>`).join('')}</g>
      <path d="M204 73 237 85V108Q235 137 204 149 171 135 171 108V85Z" fill="#137467"/>
      <path d="M201 70 233 82V106Q232 133 201 145 170 133 169 106V82Z" fill="#26a18b"/>
      <path d="m186 106 11 11 19-23" stroke="white" stroke-width="7" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`
  };
  return `<svg class="art" viewBox="0 0 300 185" fill="none" aria-hidden="true">${images[kind]}</svg>`;
}
