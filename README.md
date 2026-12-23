# Medida

App para telemóvel que regista o peso e as medidas do corpo como numa mensagem e faz os gráficos sozinha.

- **Só o peso**, ou **peso, medidas e gordura** (fita métrica, balança ou DXA).
- Aceita texto como `82,4`, `82,4 cintura 90 pescoço 38`, `ontem 82,4` ou uma conversa inteira colada do WhatsApp.
- Funciona sem internet.
- Os dados ficam só no aparelho de cada pessoa. Não há contas nem servidor, e nada pessoal deve entrar neste repositório.

## Instalar no Android

1. No telemóvel, abre **Releases** neste repositório e descarrega o `Medida-1.0.N.apk` mais recente. Também podes enviá-lo por WhatsApp a quem o quiser usar.
2. Abre o ficheiro e autoriza a instalação de apps desconhecidas, quando o Android pedir.
3. As versões seguintes instalam-se por cima e mantêm os registos.

A app funciona sempre sem internet e nem tem permissão para a usar. Faz uma cópia de segurança de vez em quando em Ajustes: sem ela, perder o telemóvel é perder os registos.

## Como sai o APK

Cada envio para `main` compila o APK no GitHub Actions, experimenta-o num emulador Android (`android/teste.py`) e só o publica se passar.
A interface está na raiz (`index.html`, `app.css`, `app.js`, `calc.js`) e a parte Android em `android/`.

**Mantém este repositório privado:** a chave que assina o APK está em `android/app/medida.keystore`. Quem a tiver pode fazer uma versão falsa que o telemóvel aceita como atualização.

## iPhone

O APK não serve para iPhone. A mesma interface funciona no Safari (Partilhar, Adicionar ao ecrã principal) se for publicada num site.

## Contas

`calc.js` tem todas as contas e `node testes.mjs` verifica-as. A gordura pela fita usa as equações de Hodgdon e Beckett
([DTIC ADA370158](https://apps.dtic.mil/sti/pdfs/ADA370158.pdf)), com erro-padrão de 3,52 (homens) e 3,61 (mulheres) pontos percentuais.

Letra: Barlow, licença OFL (`fonts/OFL.txt`).
