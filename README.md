# Açaí no Ponto - Delivery (HTML/CSS/JS)

Projeto simples e 100% front-end para montar pedidos de açaí e enviar via WhatsApp.

## Como rodar
1. Abra o arquivo `index.html` no navegador (duplo clique).
2. Opcional: sirva com um servidor estático (VS Code Live Server, http-server, etc.).

## Funcionalidades
- Montagem de pedido com validações:
  - Tamanho, Tipo e Forma de pagamento obrigatórios
  - Máx. 2 coberturas e máx. 3 frutas
- Carrinho flutuante com total automático
- Cadastro/Login de cliente (LocalStorage)
- Modal de confirmação com resumo
- Envio para WhatsApp (número: 27 99581-7852) com mensagem formatada
- Histórico básico salvo no LocalStorage
- Layout responsivo (mobile-first)

## Personalização
- Mude a chave PIX em `script.js` (const `PIX_KEY`).
- Mude o número do WhatsApp em `script.js` (const `WHATSAPP_NUMBER`).

## Deploy
- GitHub Pages: publique a pasta no repositório e ative Pages (branch main, root).
- Netlify/Vercel: arraste a pasta do projeto (aplicação estática).
- Hospedagem própria: suba os arquivos em um servidor web.

## Observações
- Nenhum backend é necessário; os dados do cliente ficam no navegador (LocalStorage).
- Para histórico completo/marketing, avalie posteriormente um backend com consentimento LGPD.



