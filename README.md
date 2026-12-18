# Mazinha Fotografias — Página de Links Automática (Banlek)

Página de links própria da **Mazinha Fotografias** (substituindo o Linktree) que **se atualiza sozinha** toda vez que um novo álbum é publicado no Banlek (`https://banlek.com/mazinhafotografias`).

## O que ela faz

- **Sincronização automática com o Banlek:** Um workflow do GitHub Actions consulta os álbuns públicos da Mazinha a cada **30 minutos** (e também pode ser disparado manualmente em 1 clique) e atualiza a página automaticamente.
- **Busca instantânea para o cliente:** Barra de pesquisa tolerante a acentos (busca por nome da corrida, escola, festa, local ou data) + filtros automáticos por tipo de evento (*Corridas & Esportes*, *Formaturas & ABC*, *Religiosos*, *Eventos Sociais*).
- **Evento mais recente em destaque:** O último álbum publicado aparece em destaque no topo com capa e botão direto para o Banlek com busca por selfie.
- **Modo Atendimento (para você e sua mãe):** Atalho discreto no rodapé ou via link `?equipe=1` que libera em cada evento botões de 1 clique:
  - **Copiar msg + link:** copia uma mensagem educada pronta para colar no WhatsApp do cliente;
  - **Enviar WhatsApp:** abre o WhatsApp já com a mensagem e link preenchidos;
  - **Só o link:** ideal para colar no sticker de link do Story do Instagram;
  - **Texto Story/Status:** legenda pronta para postar no Status do WhatsApp ou Story.

## Como publicar grátis no GitHub Pages

1. Crie um repositório público no GitHub (ex.: `mazinha-fotografias-links`).
2. Envie este projeto para a branch `main`.
3. No repositório no GitHub, vá em **Settings → Pages**:
   - Em **Build and deployment → Source**, selecione **GitHub Actions**.
4. Vá em **Settings → Actions → General → Workflow permissions**:
   - Marque **Read and write permissions** e salve.
5. Na aba **Actions**, clique em **Sincronizar Banlek e Publicar Página → Run workflow** (ou aguarde o push inicial finalizar).
6. Pronto! Os links oficiais ficam no ar em:
   - **Página para clientes:** `https://mazinhafotografias.com.br/links/`
   - **Modo Atendimento (Equipe):** `https://mazinhafotografias.com.br/links/?equipe=1`

## Dica para facilitar ainda mais o dia a dia

- **Na bio do Instagram:** coloque o link da página publicada no lugar do Linktree.
- **No WhatsApp Business da Mazinha:** crie uma resposta rápida `/fotos` enviando o link da página para o cliente buscar o evento sozinho.
- **No celular da Mazinha e no seu:** abra o link com `?equipe=1` no final (ex.: `https://.../?equipe=1`) e toque em **"Adicionar à tela inicial"** — vira um atalho tipo aplicativo já no Modo Atendimento!

## Rodando localmente

Requisitos: **Node.js 20+** (zero dependências externas).

```bash
# Atualizar a lista de eventos direto do Banlek
npm run sync

# Abrir a página localmente em http://127.0.0.1:4173
npm run dev
```
