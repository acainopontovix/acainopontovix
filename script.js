const STORAGE_KEYS = {
  customer: 'acai_no_ponto_customer',
  history: 'acai_no_ponto_history',
  cart: 'acai_no_ponto_cart',
  deliveryMode: 'acai_no_ponto_delivery_mode'
};

const WHATSAPP_NUMBER = '5527995817852'; // DDI + DDD + número
const PIX_KEY = '61223728000177';
// Coordenadas aproximadas da loja (Rod. Serafim Derenzi, 10650 - Vitória/ES)
const STORE_COORDS = { lat: -20.3538, lng: -40.3385 };

function formatCurrency(value){
  return value.toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
}

function getFormSelections(){
  const form = document.getElementById('formPedido');
  const tamanho = form.querySelector('input[name="tamanho"]:checked');
  const tipo = form.querySelector('input[name="tipo"]:checked');
  const pagamento = form.querySelector('input[name="pagamento"]:checked');
  const retirada = form.querySelector('input[name="retirada"]:checked');

  const getMulti = (group)=>[...form.querySelectorAll(`.options[data-group="${group}"] input[type="checkbox"]:checked`)].map(i=>({label:i.value, price: Number(i.dataset.price||0)}));

  const coberturas = getMulti('coberturas');
  const frutas = getMulti('frutas');
  const complementos = getMulti('complementos');
  const adicionais = getMulti('adicionais');

  const trocoValor = document.getElementById('trocoValor')?.value || '';
  const taxaValor = Number(document.getElementById('taxaValor')?.dataset.value || 0);

  return {
    tamanho: tamanho ? {label: tamanho.value, price: Number(tamanho.dataset.price)} : null,
    tipo: tipo ? tipo.value : null,
    pagamento: pagamento ? pagamento.value : null,
    retirada: retirada ? retirada.value : null,
    troco: trocoValor,
    taxa: taxaValor,
    coberturas, frutas, complementos, adicionais
  };
}

function validateSelections(sel){
  const errors = [];
  if(!sel.tamanho) errors.push('Selecione um tamanho.');
  if(!sel.tipo) errors.push('Selecione o tipo.');
  if(sel.coberturas.length>2) errors.push('Máximo de 2 coberturas.');
  if(sel.frutas.length>2) errors.push('Máximo de 2 frutas.');
  if(sel.complementos.length>4) errors.push('Máximo de 4 complementos.');
  if(!sel.retirada) errors.push('Selecione retirada na loja ou entrega.');
  return errors;
}

function computeItemTotal(sel){
  const base = sel.tamanho ? sel.tamanho.price : 0;
  const tipoExtra = (sel.tipo === 'Zero') ? 3 : 0;
  const extras = sel.adicionais.reduce((sum,a)=>sum + (a.price||0),0) + tipoExtra;
  return base + extras;
}

function getCart(){
  try{ return JSON.parse(localStorage.getItem(STORAGE_KEYS.cart)||'[]'); }catch{ return []; }
}

function saveCart(items){
  localStorage.setItem(STORAGE_KEYS.cart, JSON.stringify(items));
}

function addSelectionToCart(sel){
  const cart = getCart();
  const item = { ...sel, pagamento: null, total: computeItemTotal(sel) };
  cart.push(item);
  saveCart(cart);
}

function removeFromCart(index){
  const cart = getCart();
  cart.splice(index,1);
  saveCart(cart);
}

function clearCart(){
  saveCart([]);
}

function renderCart(){
  const cart = getCart();
  const list = document.getElementById('carrinhoItens');
  const count = document.getElementById('cartCount');
  const fabCount = document.getElementById('cartFabCount');
  if(count) count.textContent = cart.length ? String(cart.length) : '';
  if(fabCount) fabCount.textContent = cart.length ? String(cart.length) : '0';

  if(!cart.length){
    list.innerHTML = `<div class="carrinho-item"><span>Seu carrinho está vazio</span></div>`;
    document.getElementById('totalValor').textContent = formatCurrency(0);
    return { cart, total:0 };
  }

  const html = cart.map((it,idx)=>{
    const details = [
      `Tipo: ${it.tipo}`,
      it.coberturas.length? `Coberturas: ${it.coberturas.map(x=>x.label).join(', ')}` : null,
      it.frutas.length? `Frutas: ${it.frutas.map(x=>x.label).join(', ')}` : null,
      it.complementos.length? `Complementos: ${it.complementos.map(x=>x.label).join(', ')}` : null,
      it.adicionais.length? `Adicionais: ${it.adicionais.map(x=>`${x.label} (+${formatCurrency(x.price)})`).join(', ')}` : null,
    ].filter(Boolean).join(' • ');
    const itemTotal = it.tamanho.price + (it.tipo==='Zero'?3:0);
    return `<div class=\"carrinho-item collapsible\" data-index=\"${idx}\">\n      <div class=\"meta\">\n        <strong>${it.tamanho.label} - ${formatCurrency(itemTotal)}</strong>\n        <div class=\"details\"><button class=\"detail-close\" data-detail-close=\"${idx}\">✕</button>${details || 'Sem detalhes'}</div>\n      </div>\n      <div class=\"actions\">\n        <button class=\"remove\" data-remove=\"${idx}\">Remover</button>\n      </div>\n    </div>`;
  }).join('');

  list.innerHTML = html;

  const total = cart.reduce((s,i)=>s + (i.total||0),0);
  const taxa = Number(document.getElementById('taxaValor')?.dataset.value || 0);
  document.getElementById('totalValor').textContent = formatCurrency(total + taxa);

  // update payment label with total on selected option (cart or current selection)
  annotatePaymentWithTotal(getCurrentOrderTotal());

  if(cart.length===0){
    try{ localStorage.removeItem(STORAGE_KEYS.deliveryMode); }catch{}
  }

  // bind remove
  list.querySelectorAll('[data-remove]').forEach(btn=>{
    btn.addEventListener('click',()=>{
      removeFromCart(Number(btn.dataset.remove));
      renderCart();
    });
  });

  list.querySelectorAll('.carrinho-item.collapsible').forEach(row=>{
    row.addEventListener('click',(e)=>{
      if(e.target.closest('.remove')) return;
      if(e.target.closest('[data-detail-close]')){ row.classList.remove('expanded'); return; }
      row.classList.toggle('expanded');
    });
  });

  return { cart, total };
}

function annotatePaymentWithTotal(orderTotal){
  const paymentGroup = document.querySelector('.options[data-group="pagamento"]');
  const labels = paymentGroup ? paymentGroup.querySelectorAll('label') : [];
  // remove any previous totals or hints
  labels.forEach(l=>{
    const span = l.querySelector('.pay-total');
    if(span) span.remove();
  });
  const hint = paymentGroup?.querySelector('.pay-total-hint');
  if(hint) hint.remove();
  // do not add totals next to payment options anymore
}

function getCurrentOrderTotal(){
  const cart = getCart();
  const taxa = Number(document.getElementById('taxaValor')?.dataset.value || 0);
  if(cart.length>0){
    const cartTotal = cart.reduce((s,i)=>s + (i.total||0),0);
    return cartTotal + taxa;
  }
  const sel = getFormSelections();
  const itemTotal = computeItemTotal(sel);
  return itemTotal + taxa;
}

function toggleModal(id, show){
  const el = document.getElementById(id);
  if(show) el.classList.remove('hidden');
  else el.classList.add('hidden');
}

function getCustomer(){
  try{ return JSON.parse(localStorage.getItem(STORAGE_KEYS.customer)||'null'); }catch{ return null; }
}

function saveCustomer(data){
  localStorage.setItem(STORAGE_KEYS.customer, JSON.stringify(data));
}

function saveHistory(order){
  const cur = JSON.parse(localStorage.getItem(STORAGE_KEYS.history)||'[]');
  cur.unshift(order);
  localStorage.setItem(STORAGE_KEYS.history, JSON.stringify(cur.slice(0,50)));
}

function buildAddress(c){
  return `${c.rua}, ${c.numero}${c.complemento? ' - ' + c.complemento: ''} - ${c.bairro} - ${c.cidade} - CEP ${c.cep}`;
}

function buildWhatsappMessage(customer, items, pagamento, total, troco, retirada, taxa){
  const lines = [];
  lines.push('PEDIDO AÇAÍ NO PONTO');
  lines.push('');
  lines.push('CLIENTE:');
  lines.push(`Nome: ${customer.nome}`);
  lines.push(`Telefone: ${customer.telefone}`);
  const shortAddress = `${customer.rua}, ${customer.numero}${customer.complemento? ' - ' + customer.complemento: ''} - ${customer.bairro}`;
  lines.push('Pedidos:');

  items.forEach((it)=>{
    const cob = it.coberturas.map(x=>x.label).join(', ') || '-';
    const fru = it.frutas.map(x=>x.label).join(', ') || '-';
    const comp = it.complementos.map(x=>x.label).join(', ') || '-';
    const add = it.adicionais.map(x=>`${x.label} (+${formatCurrency(x.price)})`).join(', ') || '-';
    lines.push(`➡ Tamanho: ${it.tamanho.label}`);
    lines.push(`     Tipo: ${it.tipo}`);
    lines.push(`     Coberturas: ${cob}`);
    lines.push(`     Frutas: ${fru}`);
    lines.push(`     Complementos: ${comp}`);
    lines.push(`     Adicionais: ${add}`);
    lines.push('');
  });

  lines.push('forma de pagamento:');
  lines.push('');
  if(pagamento==='PIX'){
    lines.push(`💸 PIX (chave: ${PIX_KEY})`);
  }else if(pagamento && pagamento.includes('Crédito')){
    lines.push('💳 Cartão (Crédito)');
  }else if(pagamento && pagamento.includes('Débito')){
    lines.push('💳 Cartão (Débito)');
  }else if(pagamento==='Dinheiro'){
    lines.push('💵 Dinheiro');
    if(troco) lines.push(`Troco para: ${troco}`);
  }
  lines.push('');

  // Tipo de retirada/entrega explícito
  if(retirada){
    lines.push(`Tipo: ${retirada}`);
  }

  if(retirada==='Entrega'){
    lines.push('🛵 Delivery (taxa de entrega a combinar com o atendente)');
    lines.push(`🏠 ${shortAddress}`);
    lines.push('Estimativa: entre 50~60 minutos, podendo chegar antes');
  }else{
    lines.push('🏬 Retirar na loja');
    lines.push('Estimativa: 20 a 30 min. Atendente informará se ficar pronto antes');
  }
  lines.push('');
  lines.push(`Total: ${formatCurrency(total + (taxa||0))}`);
  lines.push('');
  lines.push('Obrigado pela preferência, se precisar de algo é só chamar! 😉');

  return encodeURIComponent(lines.join('\n'));
}

function openWhatsapp(urlEncodedMessage){
  const url = `https://wa.me/${WHATSAPP_NUMBER}?text=${urlEncodedMessage}`;
  window.open(url,'_blank');
}

function attachOptionHandlers(){
  document.querySelectorAll('.options input').forEach(input=>{
    input.addEventListener('change',()=>{
      const wrapper = input.closest('label');
      if(input.type==='radio'){
        // clear actives in group
        wrapper.parentElement.querySelectorAll('label').forEach(l=>l.classList.remove('active'));
      }
      if(input.checked){ wrapper.classList.add('active'); } else { wrapper.classList.remove('active'); }

      // enforce limits
      const options = input.closest('.options');
      const max = Number(options.dataset.max||0);
      if(max>0){
        const checked = options.querySelectorAll('input[type="checkbox"]:checked');
        if(checked.length>max){
          input.checked = false; wrapper.classList.remove('active');
          alert(`Você pode selecionar no máximo ${max} opções.`);
        }
      }

      // show/hide troco when choosing payment
      if(input.name==='pagamento'){
        const isCash = input.value==='Dinheiro' && input.checked;
        const wrap = document.getElementById('trocoWrapper');
        if(wrap){
          if(isCash) wrap.classList.remove('hidden'); else wrap.classList.add('hidden');
        }
        // refresh total hint on selected payment (cart or current selection)
        annotatePaymentWithTotal(getCurrentOrderTotal());
      }

      // show/hide taxa when choosing retirada/entrega
      if(input.name==='retirada'){
        const isDelivery = input.value==='Entrega' && input.checked;
        // Enforce single mode for the whole cart
        const cartNow = getCart();
        const savedMode = localStorage.getItem(STORAGE_KEYS.deliveryMode);
        if(cartNow.length>0 && savedMode && savedMode !== input.value && input.checked){
          alert('Você já possui itens no carrinho. Para alterar entre Retirada e Entrega, esvazie o carrinho.');
          // revert selection
          input.checked = false;
          const prev = document.querySelector(`input[name="retirada"][value="${savedMode}"]`);
          if(prev){
            prev.checked = true;
            // update active UI classes
            const group = input.closest('.options');
            if(group){ group.querySelectorAll('label').forEach(l=>l.classList.remove('active')); }
            prev.closest('label')?.classList.add('active');
          }
          return;
        } else if(input.checked){
          localStorage.setItem(STORAGE_KEYS.deliveryMode, input.value);
        }
        const avisoEntrega = document.getElementById('entregaAviso');
        const avisoRetirada = document.getElementById('retiradaAviso');
        if(avisoEntrega){ avisoEntrega.classList.toggle('hidden', !isDelivery); }
        if(avisoRetirada){ avisoRetirada.classList.toggle('hidden', isDelivery); }
        // se não for entrega, zera a taxa para não somar no total
        const taxaLabel = document.getElementById('taxaValor');
        if(!isDelivery && taxaLabel){
          taxaLabel.dataset.value = '0';
          taxaLabel.textContent = formatCurrency(0);
          renderCart();
        }
      }

      // generic refresh to keep total hint accurate when any option changes
      annotatePaymentWithTotal(getCurrentOrderTotal());
    });
  });
}

function bindModals(){
  document.querySelectorAll('[data-close]').forEach(b=>b.addEventListener('click',()=>{
    b.closest('.modal').classList.add('hidden');
  }));

  document.querySelectorAll('.tab').forEach(tab=>{
    tab.addEventListener('click',()=>{
      document.querySelectorAll('.tab').forEach(t=>t.classList.remove('active'));
      document.querySelectorAll('.panel').forEach(p=>p.classList.remove('active'));
      tab.classList.add('active');
      const id = tab.dataset.tab;
      document.getElementById(`tab-${id}`).classList.add('active');
    });
  });
}

function handleCadastro(){
  const form = document.getElementById('formCadastro');
  form.addEventListener('submit',(e)=>{
    e.preventDefault();
    const data = Object.fromEntries(new FormData(form).entries());
    // basic required
    const required = ['nome','telefone','rua','numero','bairro','senha'];
    for(const k of required){
      if(!String(data[k]||'').trim()){
        alert('Preencha todos os campos obrigatórios.');
        return;
      }
    }
    saveCustomer(data);
    toggleModal('modalCadastro',false);
    proceedToConfirmation();
  });

  const login = document.getElementById('formLogin');
  login.addEventListener('submit',(e)=>{
    e.preventDefault();
    const tel = login.telefoneLogin.value.trim();
    const senha = login.senhaLogin.value;
    const c = getCustomer();
    if(!c){ alert('Nenhum cadastro encontrado. Cadastre-se.'); return; }
    if(c.telefone===tel && c.senha===senha){
      toggleModal('modalCadastro',false);
      proceedToConfirmation();
    }else{
      alert('Telefone ou senha inválidos.');
    }
  });
}

function proceedToConfirmation(){
  // ensure cart has at least one item; if empty, try add current valid selection
  let cart = getCart();
  if(!cart.length){
    const selNow = getFormSelections();
    const errs = validateSelections(selNow);
    if(errs.length){ alert('Seu carrinho está vazio. ' + errs.join(' ')); return; }
    addSelectionToCart(selNow);
    cart = getCart();
  }

  const pagamentoSel = document.querySelector('input[name="pagamento"]:checked');
  if(!pagamentoSel){ alert('Selecione a forma de pagamento.'); return; }

  const customer = getCustomer();
  if(!customer){ toggleModal('modalCadastro',true); return; }

  const total = cart.reduce((s,i)=>s+(i.total||0),0);

  // Garantir que a escolha exibida e enviada seja a mesma salva para o carrinho
  const savedMode = localStorage.getItem(STORAGE_KEYS.deliveryMode);
  const selectedMode = document.querySelector('input[name="retirada"]:checked')?.value || '';
  const retiradaVal = savedMode || selectedMode;
  // Se houver divergência visual, alinhar UI ao modo salvo
  if(savedMode && selectedMode !== savedMode){
    const radio = document.querySelector(`input[name="retirada"][value="${savedMode}"]`);
    if(radio){
      radio.checked = true;
      radio.closest('label')?.classList.add('active');
    }
  }

  const resumo = document.getElementById('resumoPedido');
  resumo.innerHTML = '';
  const addLine = (label,value)=>{
    const div = document.createElement('div');
    div.className='linha';
    div.innerHTML = `<span>${label}</span><strong>${value}</strong>`;
    resumo.appendChild(div);
  };

  addLine('Cliente', customer.nome);
  addLine('Telefone', customer.telefone);
  addLine('Endereço', buildAddress(customer));

  cart.forEach((it,idx)=>{
    addLine(`#${idx+1} Tamanho`, `${it.tamanho.label}`);
    addLine(`#${idx+1} Tipo`, it.tipo);
    addLine(`#${idx+1} Coberturas`, it.coberturas.map(x=>x.label).join(', ') || '-');
    addLine(`#${idx+1} Frutas`, it.frutas.map(x=>x.label).join(', ') || '-');
    addLine(`#${idx+1} Complementos`, it.complementos.map(x=>x.label).join(', ') || '-');
    addLine(`#${idx+1} Adicionais`, it.adicionais.map(x=>`${x.label} (+${formatCurrency(x.price)})`).join(', ') || '-');
  });

  const pagamento = pagamentoSel.value;
  addLine('Pagamento', pagamento);
  if(pagamento==='Dinheiro'){
    const troco = document.getElementById('trocoValor')?.value || '';
    if(troco) addLine('Troco para', troco);
  }
  if(pagamento==='PIX') addLine('Chave PIX', PIX_KEY);
  const retiradaSel = retiradaVal;
  addLine('Retirada/Entrega', retiradaSel);
  if(retiradaSel==='Entrega'){
    const taxa = Number(document.getElementById('taxaValor')?.dataset.value || 0);
    if(taxa) addLine('Taxa de entrega', formatCurrency(taxa));
  }
  const taxaTotal = Number(document.getElementById('taxaValor')?.dataset.value || 0);
  addLine('Total', formatCurrency(total + taxaTotal));

  toggleModal('modalConfirmacao',true);

  const btn = document.getElementById('btnConfirmarWhats');
  btn.onclick = ()=>{
    const troco = document.getElementById('trocoValor')?.value || '';
    const retirada = retiradaVal;
    const taxa = Number(document.getElementById('taxaValor')?.dataset.value || 0);
    const text = buildWhatsappMessage(customer, cart, pagamento, total, troco, retirada, taxa);
    openWhatsapp(text);
    saveHistory({ date: new Date().toISOString(), customer, items: cart, pagamento, total });
    clearCart();
    renderCart();
    toggleModal('modalConfirmacao',false);
  };
}

function init(){
  attachOptionHandlers();
  bindModals();
  handleCadastro();

  document.getElementById('btnAddCarrinho').addEventListener('click',()=>{
    const sel = getFormSelections();
    const errors = validateSelections(sel);
    if(errors.length){ alert(errors.join('\n')); return; }
    addSelectionToCart(sel);
    // reset selections (except pagamento)
    const form = document.getElementById('formPedido');
    const savedPayment = form.querySelector('input[name="pagamento"]:checked');
    form.reset();
    document.querySelectorAll('.options label').forEach(l=>l.classList.remove('active'));
    if(savedPayment){ savedPayment.checked = true; savedPayment.closest('label').classList.add('active'); }
    renderCart();
  });

  document.getElementById('btnFinalizar').addEventListener('click',()=>{
    const customer = getCustomer();
    if(!customer){ toggleModal('modalCadastro',true); } else { proceedToConfirmation(); }
  });
  const btnFinalizarCart = document.getElementById('btnFinalizarCart');
  if(btnFinalizarCart){
    btnFinalizarCart.addEventListener('click',()=>{
      const customer = getCustomer();
      // fechar a aba do carrinho ao finalizar pelo carrinho
      cartPanel.classList.add('collapsed');
      cartPanel.classList.remove('centered');
      cartPanel.setAttribute('aria-hidden','true');
      if(!customer){ toggleModal('modalCadastro',true); } else { proceedToConfirmation(); }
    });
  }

  document.getElementById('btnLogin').addEventListener('click',()=>toggleModal('modalCadastro',true));
  document.getElementById('btnClearCart').addEventListener('click',()=>{
    clearCart();
    renderCart();
  });

  document.getElementById('btnContato').addEventListener('click',()=>{
    openWhatsapp(encodeURIComponent('Olá, gostaria de falar com um atendente'));
  });

  renderCart();

  // FAB: toggle cart
  const fab = document.getElementById('btnToggleCart');
  const cartPanel = document.getElementById('carrinho');
  if(fab && cartPanel){
    fab.addEventListener('click',()=>{
      const isCollapsed = cartPanel.classList.toggle('collapsed');
      cartPanel.setAttribute('aria-hidden', String(isCollapsed));
      if(!isCollapsed){
        cartPanel.classList.add('centered');
      }
    });
  }
  const btnCloseCart = document.getElementById('btnCloseCart');
  if(btnCloseCart){
    btnCloseCart.addEventListener('click',()=>{
      cartPanel.classList.add('collapsed');
      cartPanel.classList.remove('centered');
      cartPanel.setAttribute('aria-hidden','true');
    });
  }

  // Abrir cadastro ao carregar o site se não houver cliente salvo
  const existing = getCustomer();
  if(!existing){
    toggleModal('modalCadastro', true);
  }

  // Calcular taxa via geolocalização
  const btnCalc = document.getElementById('btnCalcularTaxa');
  const btnApply = document.getElementById('btnAplicarDistancia');
  const taxaLabel = document.getElementById('taxaValor');
  const distInput = document.getElementById('distanciaManual');
  const enderecoInput = document.getElementById('enderecoManual');
  const btnEndereco = document.getElementById('btnAplicarEndereco');
  function haversineKm(a,b){
    const R = 6371; // km
    const dLat = (b.lat - a.lat) * Math.PI/180;
    const dLng = (b.lng - a.lng) * Math.PI/180;
    const lat1 = a.lat * Math.PI/180;
    const lat2 = b.lat * Math.PI/180;
    const h = Math.sin(dLat/2)**2 + Math.cos(lat1)*Math.cos(lat2)*Math.sin(dLng/2)**2;
    return 2*R*Math.asin(Math.sqrt(h));
  }
  function setTaxaByKm(km){
    const dist = Math.max(0, km||0);
    let taxa = 0;
    if(dist >= 3){
      taxa = 2; // base a partir de 3km
      const extraKm = dist - 3;
      const extraSteps = Math.ceil(extraKm/2);
      taxa += extraSteps * 1; // +R$1 a cada 2km adicionais
    }
    if(taxaLabel){
      taxaLabel.dataset.value = String(taxa);
      taxaLabel.textContent = formatCurrency(taxa);
    }
    renderCart();
  }
  if(btnCalc){
    btnCalc.addEventListener('click',()=>{
      if(!navigator.geolocation){ alert('Geolocalização não suportada. Informe a distância manualmente.'); return; }
      navigator.geolocation.getCurrentPosition((pos)=>{
        const km = haversineKm({lat: pos.coords.latitude, lng: pos.coords.longitude}, STORE_COORDS);
        setTaxaByKm(km);
        if(distInput) distInput.value = km.toFixed(2);
      },()=>{
        alert('Não foi possível obter sua localização. Informe a distância manualmente.');
      });
    });
  }
  if(btnApply && distInput){
    btnApply.addEventListener('click',()=>{
      const km = Number(distInput.value || 0);
      setTaxaByKm(km);
    });
  }

  // Aplicar modo de entrega/retirada salvo, se existir
  const savedMode = localStorage.getItem(STORAGE_KEYS.deliveryMode);
  if(savedMode){
    const radio = document.querySelector(`input[name="retirada"][value="${savedMode}"]`);
    if(radio){
      radio.checked = true;
      radio.dispatchEvent(new Event('change'));
      radio.closest('label')?.classList.add('active');
    }
  }

  // Geocodificar endereço via Google Maps Distance Matrix API (necessita chave)
  if(btnEndereco && enderecoInput){
    btnEndereco.addEventListener('click',async()=>{
      const endereco = enderecoInput.value.trim();
      if(!endereco){ alert('Informe um endereço.'); return; }
      const apiKey = window.GOOGLE_MAPS_API_KEY || '';
      if(!apiKey){ alert('Configurar GOOGLE_MAPS_API_KEY para calcular via Google.'); return; }
      try{
        // 1) geocode destino
        const geoRes = await fetch(`https://maps.googleapis.com/maps/api/geocode/json?address=${encodeURIComponent(endereco)}&key=${apiKey}`);
        const geoJson = await geoRes.json();
        if(!geoJson.results?.[0]){ alert('Endereço não encontrado.'); return; }
        const dest = geoJson.results[0].geometry.location; // {lat,lng}
        // 2) distance matrix
        const origins = `${STORE_COORDS.lat},${STORE_COORDS.lng}`;
        const destinations = `${dest.lat},${dest.lng}`;
        const dmRes = await fetch(`https://maps.googleapis.com/maps/api/distancematrix/json?origins=${origins}&destinations=${destinations}&units=metric&key=${apiKey}`);
        const dmJson = await dmRes.json();
        const row = dmJson.rows?.[0]?.elements?.[0];
        if(!row || row.status!=='OK'){ alert('Não foi possível calcular a distância.'); return; }
        const meters = row.distance.value; // metros
        const km = meters/1000;
        if(distInput) distInput.value = km.toFixed(2);
        setTaxaByKm(km);
      }catch(err){
        alert('Erro ao consultar Google Maps.');
      }
    });
  }

  // Link Google removido por solicitação; calculo via GPS ou manual

  // Removido: atualização periódica do total na forma de pagamento
}

document.addEventListener('DOMContentLoaded', init);


