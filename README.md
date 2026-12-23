# Medida

App para telemóvel que regista o peso e as medidas do corpo como numa mensagem e faz os gráficos sozinha.

- **Só o peso**, ou **peso, medidas e gordura** (fita métrica, balança ou DXA).
- Aceita texto como `82,4`, `82,4 cintura 90 pescoço 38`, `ontem 82,4` ou uma conversa inteira colada do WhatsApp.
- Funciona sem internet depois da primeira abertura.
- Os dados ficam só no aparelho de cada pessoa. Não há contas nem servidor, e nada pessoal deve entrar neste repositório.

## Instalar no telemóvel

1. Abre o endereço da app no Safari (iPhone) ou no Chrome (Android).
2. iPhone: Partilhar, depois Adicionar ao ecrã principal. Android: menu, depois Instalar app.
3. Abre a app pelo ícone e só então começa a registar. No iPhone, o ícone e o Safari guardam dados separados.

Faz uma cópia de segurança de vez em quando em Ajustes: sem ela, perder o telemóvel é perder os registos.

## Publicar

Settings, Pages, Deploy from a branch, `main`, `/ (root)`. Em cada versão nova, muda o número `V` em `sw.js`.

## Contas

`calc.js` tem todas as contas e `node testes.mjs` verifica-as. A gordura pela fita usa as equações de Hodgdon e Beckett
([DTIC ADA370158](https://apps.dtic.mil/sti/pdfs/ADA370158.pdf)), com erro-padrão de 3,52 (homens) e 3,61 (mulheres) pontos percentuais.

Letra: Barlow, licença OFL (`fonts/OFL.txt`).
