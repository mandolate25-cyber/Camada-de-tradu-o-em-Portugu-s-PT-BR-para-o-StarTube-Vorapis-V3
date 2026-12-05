// ==UserScript==
// @name         StarTube PT-BR (camada de tradução)
// @namespace    https://github.com/startube-ptbr/layer
// @version      1.0.0
// @description  Tradução completa para Português do Brasil (estilo YouTube 2016–2017) sobre Vorapis V3 + StarTube, sem modificar o código do StarTube.
// @match        *://www.youtube.com/*
// @exclude      *://www.youtube.com/live_chat*
// @run-at       document-idle
// @grant        none
// @license      MIT
// ==/UserScript==

/*
 * ─────────────────────────────────────────────────────────────────────────────
 *  COMO FUNCIONA
 *  • Não toca no StarTube nem no V3: apenas observa o DOM e troca textos.
 *  • Tradução por CORRESPONDÊNCIA EXATA do texto inteiro do nó (nunca parcial),
 *    mais regras regex ancoradas (^...$) para textos com números/datas.
 *  • Ignora conteúdo de usuário (títulos, canais, comentários, descrições,
 *    legendas) e <script>/<style>/<textarea>/<code>/<pre>/<svg>.
 *  • Traduz também title / placeholder / aria-label / data-tooltip-text.
 *
 *  COMO EDITAR
 *  • Adicione/ajuste termos em DICT_USER (tem prioridade sobre tudo).
 *  • Console do navegador (F12):  StarTubePTBR.collect(true)  → navegue um pouco
 *    → StarTubePTBR.missing()  lista os textos em inglês ainda sem tradução.
 *  • Desligar temporariamente:  localStorage['stx-ptbr-disabled']='1'  (recarregue)
 * ─────────────────────────────────────────────────────────────────────────────
 */

(function () {
  'use strict';

  if (window.__STX_PTBR_LOADED__) return;
  window.__STX_PTBR_LOADED__ = true;
  try { if (localStorage.getItem('stx-ptbr-disabled') === '1') return; } catch (e) { /* ignore */ }

  /* ═══════════════════════════════════════════════════════════════════════════
   *  1. CONFIGURAÇÃO
   * ═════════════════════════════════════════════════════════════════════════ */
  const CFG = {
    // Atributos HTML traduzidos
    ATTRS: ['title', 'placeholder', 'aria-label', 'data-tooltip-text', 'data-tooltip-title'],

    // Nunca traduzir dentro destes elementos (tags técnicas + CONTEÚDO DE USUÁRIO)
    EXCLUDE: [
      // tags técnicas / editáveis
      'script', 'style', 'noscript', 'template', 'textarea', 'code', 'pre', 'svg',
      '[contenteditable=""]', '[contenteditable="true"]',
      // títulos de vídeo / playlist
      '.watch-title', '#eow-title', '#watch-headline-title', '.yt-lockup-title', '.pl-video-title',
      '.playlist-title', '.ytp-title', '.ytp-title-link', '.ytp-videowall-still-info-content',
      // nomes de canal / usuário
      '.yt-user-name', '.g-hovercard', '.branded-page-header-title', '.st-owner-name',
      '.st-owner-name-text', '.comment-author', '.attribution',
      // descrições
      '#eow-description', '#watch-description-text', '.yt-lockup-description', '.st-desc-content',
      '.about-description',
      // comentários
      '.comment-text', '.comment-text-content', '.comment-renderer-text', '.text-content', '.Ct',
      '.st-teaser-comment-text',
      // legendas do player
      '.ytp-caption-segment', '.captions-text', '.caption-visual-line'
    ].join(','),

    // Elementos cujo TEXTO o StarTube lê do DOM e interpreta (split/includes em inglês).
    // Traduzidos só depois de DEFER_MS para não quebrar a lógica do StarTube.
    DEFER: '.num-results, .link_action_text, .yt-user-videos',
    DEFER_MS: 4000,

    FLUSH_DELAY: 40,     // debounce do lote (ms)
    SLICE_MS: 12,        // orçamento de tempo por fatia de processamento
    MAX_TEXT_LEN: 600    // textos maiores que isso nunca são traduzidos
  };

  /* ═══════════════════════════════════════════════════════════════════════════
   *  2. DICIONÁRIO PRINCIPAL  (inglês → pt-BR, texto inteiro do nó)
   *  Dica: ':' , '...' , '…' e atalhos " (k)" no fim são tratados automaticamente,
   *  então "Views:" usa a chave "Views"; "Loading..." usa "Loading".
   * ═════════════════════════════════════════════════════════════════════════ */
  const DICT_PTBR = {
    // ── Barra lateral esquerda (guia) ──────────────────────────────────────
    'Subscriptions': 'Inscrições',
    'History': 'Histórico',
    'Watch History': 'Histórico de exibição',
    'Watch Later': 'Assistir mais tarde',
    'Watch later': 'Assistir mais tarde',
    'Liked videos': 'Vídeos marcados como gostei',
    'Liked Videos': 'Vídeos marcados como gostei',
    'Show more': 'Mostrar mais',
    'Show less': 'Mostrar menos',
    'Show fewer': 'Mostrar menos',
    'Guide': 'Guia',
    'Guide (left sidebar)': 'Guia (barra lateral esquerda)',
    'Best of YouTube': 'O melhor do YouTube',
    'Browse channels': 'Procurar canais',
    'Browse Channels': 'Procurar canais',
    'Browse': 'Procurar',
    'What to Watch': 'O que assistir',
    'Popular on YouTube': 'Popular no YouTube',
    'Trending': 'Em alta',
    'Music': 'Música',
    'Sports': 'Esportes',
    'Gaming': 'Jogos',
    'Movies': 'Filmes',
    'Movies & Shows': 'Filmes e programas de TV',
    'Shows': 'Programas',
    'Live': 'Ao vivo',
    'News': 'Notícias',
    'Education': 'Educação',
    'Learning': 'Aprender',
    'Fashion & Beauty': 'Moda e beleza',
    'Library': 'Biblioteca',
    'Your videos': 'Seus vídeos',
    'Your Videos': 'Seus vídeos',
    'My Videos': 'Meus vídeos',
    'My videos': 'Meus vídeos',
    'My Channel': 'Meu canal',
    'My channel': 'Meu canal',
    'Your channel': 'Seu canal',
    'Purchases': 'Compras',
    'From YouTube': 'Do YouTube',
    'Recommended': 'Recomendados',
    'Recommended for you': 'Recomendados para você',
    'Manage subscriptions': 'Gerenciar inscrições',
    'Subscription manager': 'Gerenciador de inscrições',
    'Add channel': 'Adicionar canal',
    'Clear all watch history': 'Limpar todo o histórico de exibição',
    'Pause watch history': 'Pausar histórico de exibição',
    'Search history': 'Histórico de pesquisa',
    'Clear all search history': 'Limpar todo o histórico de pesquisa',
    'Remove': 'Remover',
    'Today': 'Hoje',
    'Yesterday': 'Ontem',
    'This week': 'Esta semana',
    'Last week': 'Semana passada',
    'This month': 'Este mês',
    'This year': 'Este ano',
    'Last hour': 'Última hora',
    'Older': 'Mais antigos',
    'New': 'Novo',

    // ── Barra superior, conta e busca ──────────────────────────────────────
    'Search': 'Pesquisar',
    'Upload': 'Enviar',
    'Upload video': 'Enviar vídeo',
    'Sign in': 'Fazer login',
    'Sign In': 'Fazer login',
    'Log in': 'Fazer login',
    'Sign out': 'Sair',
    'Sign up': 'Criar conta',
    'Create Account': 'Criar conta',
    'Create': 'Criar',
    'Create post': 'Criar postagem',
    'Go live': 'Transmitir ao vivo',
    'Go Live': 'Transmitir ao vivo',
    'Notifications': 'Notificações',
    'Apps': 'Apps',
    'YouTube apps': 'Apps do YouTube',
    'Creator Studio': 'Estúdio de criação',
    'My Account': 'Minha conta',
    'Switch account': 'Alternar conta',
    'Other accounts': 'Outras contas',
    'Add account': 'Adicionar conta',
    'Accounts': 'Contas',
    'Manage your Google Account': 'Gerenciar sua Conta do Google',
    'YouTube settings': 'Configurações do YouTube',
    'Settings': 'Configurações',
    'Restricted Mode': 'Modo restrito',
    'Language': 'Idioma',
    'Location': 'Local',
    'Worldwide': 'Mundial',
    'Dark theme': 'Tema escuro',
    'Dark theme turns the light surfaces of the page dark, creating an experience ideal for night. Try it out!':
      'O tema escuro escurece as superfícies claras da página, criando uma experiência ideal para a noite. Experimente!',
    'Your Dark theme setting will apply to this browser only.':
      'Sua configuração de tema escuro será aplicada somente a este navegador.',
    'Refresh': 'Atualizar',
    'Refresh page': 'Atualizar página',
    'Close': 'Fechar',
    'Cancel': 'Cancelar',
    'Done': 'Concluído',
    'Save': 'Salvar',
    'Back': 'Voltar',
    'Next': 'Próximo',
    'Previous': 'Anterior',
    'Loading': 'Carregando',
    'Load more': 'Carregar mais',
    'Load more suggestions': 'Carregar mais sugestões',
    'Help': 'Ajuda',
    'Send feedback': 'Enviar feedback',
    'Report history': 'Histórico de denúncias',

    // ── Rodapé / apps do Google ────────────────────────────────────────────
    'Press': 'Imprensa',
    'Copyright': 'Direitos autorais',
    'Creators': 'Criadores',
    'Advertise': 'Publicidade',
    'Developers': 'Desenvolvedores',
    'Terms': 'Termos',
    'Privacy': 'Privacidade',
    'Policy & Safety': 'Política e Segurança',
    'Test new features': 'Testar os novos recursos',
    'How YouTube works': 'Como o YouTube funciona',
    'Contact us': 'Fale conosco',
    'Even more from Google': 'Ainda mais do Google',
    'YouTube for Artists': 'YouTube para Artistas',
    'Creator Academy': 'Academia de Criadores',
    'Creator': 'Criador',
    'Calendar': 'Agenda',
    'Translate': 'Tradutor',
    'Photos': 'Fotos',
    'Books': 'Livros',
    'Finance': 'Finanças',
    'Docs': 'Documentos',
    'Contacts': 'Contatos',

    // ── Página de canal ────────────────────────────────────────────────────
    'Home': 'Início',
    'Videos': 'Vídeos',
    'Playlists': 'Playlists',
    'Discussion': 'Discussão',
    'Channels': 'Canais',
    'About': 'Sobre',
    'Uploads': 'Envios',
    'Subscribe': 'Inscrever-se',
    'Subscribed': 'Inscrito',
    'Unsubscribe': 'Cancelar inscrição',
    'Featured': 'Em destaque',
    'Featured Videos': 'Vídeos em destaque',
    'Featured Channels': 'Canais em destaque',
    'Related Channels': 'Canais relacionados',
    'Related channels': 'Canais relacionados',
    'Community': 'Comunidade',
    'Popular uploads': 'Envios populares',
    'Popular Uploads': 'Envios populares',
    'Recent uploads': 'Envios recentes',
    'Uploaded Videos': 'Vídeos enviados',
    'Uploaded videos': 'Vídeos enviados',
    'Uploaded by': 'Enviado por',
    'Most popular': 'Mais populares',
    'Newest': 'Mais recentes',
    'Oldest': 'Mais antigos',
    'Sort by': 'Ordenar por',
    'Date added (newest - oldest)': 'Data de adição (mais recente - mais antiga)',
    'Date added (oldest - newest)': 'Data de adição (mais antiga - mais recente)',
    'Joined': 'Data de ingresso',
    'Date Joined': 'Data de ingresso',
    'Stats': 'Estatísticas',
    'Description': 'Descrição',
    'Details': 'Detalhes',
    'Links': 'Links',
    'Send message': 'Enviar mensagem',
    'Report user': 'Denunciar usuário',
    'Customize channel': 'Personalizar canal',
    'Manage videos': 'Gerenciar vídeos',
    'No videos': 'Nenhum vídeo',
    'See all': 'Ver tudo',
    'See more featured videos': 'Ver mais vídeos em destaque',
    'Channel Activity': 'Atividade do canal',
    'Channel videos': 'Vídeos do canal',
    'Top 100': 'Top 100',
    'Hype': 'Hype',
    'My hyped': 'Meus hypes',
    'Check out the videos that fans hyped the most this week!':
      'Confira os vídeos que os fãs mais deram hype esta semana!',
    'Videos being watched right now': 'Vídeos sendo assistidos agora',

    // ── Página de vídeo e metadados ────────────────────────────────────────
    'views': 'visualizações',
    'view': 'visualização',
    'Views': 'Visualizações',
    'Published on': 'Publicado em',
    'Published': 'Publicado',
    'Uploaded on': 'Enviado em',
    'Premiered': 'Estreou em',
    'Streamed live on': 'Transmitido ao vivo em',
    'Add to': 'Adicionar a',
    'Add to playlist': 'Adicionar à playlist',
    'Create new playlist': 'Criar nova playlist',
    'Save playlist': 'Salvar playlist',
    'Shuffle play': 'Reprodução aleatória',
    'Play all': 'Reproduzir tudo',
    'Share': 'Compartilhar',
    'Share this video': 'Compartilhar este vídeo',
    'Embed': 'Incorporar',
    'Email': 'E-mail',
    'Copy': 'Copiar',
    'Start at': 'Iniciar em',
    'Options': 'Opções',
    'More': 'Mais',
    'More actions': 'Mais ações',
    'More videos': 'Mais vídeos',
    'More From': 'Mais de',
    'From': 'De',
    'Like': 'Gostei',
    'Unlike': 'Desfazer "Gostei"',
    'Dislike': 'Não gostei',
    'Remove Dislike': 'Desfazer "Não gostei"',
    'I like this': 'Gostei',
    'I dislike this': 'Não gostei',
    'Report': 'Denunciar',
    'Report Video': 'Denunciar vídeo',
    'Report video': 'Denunciar vídeo',
    'Flag': 'Denunciar',
    'Transcript': 'Transcrição',
    'Statistics': 'Estatísticas',
    'Video Statistics': 'Estatísticas do vídeo',
    'Video info': 'Informações do vídeo',
    'Info': 'Informações',
    'Category': 'Categoria',
    'License': 'Licença',
    'Standard YouTube License': 'Licença padrão do YouTube',
    'Creative Commons Attribution license (reuse allowed)': 'Licença de atribuição Creative Commons (reutilização permitida)',
    'Song': 'Música',
    'Artist': 'Artista',
    'Album': 'Álbum',
    'Licensed to YouTube by': 'Licenciado para o YouTube por',
    'Up next': 'A seguir',
    'Related': 'Relacionados',
    'Related videos': 'Vídeos relacionados',
    'Related Videos': 'Vídeos relacionados',
    'Suggestions': 'Sugestões',
    'Now playing': 'Reproduzindo agora',
    'Comments': 'Comentários',
    'All Comments': 'Todos os comentários',
    'Top comments': 'Principais comentários',
    'Newest first': 'Mais recentes primeiro',
    'Reply': 'Responder',
    'View reply': 'Ver resposta',
    'Show replies': 'Mostrar respostas',
    'Hide replies': 'Ocultar respostas',
    'Load more comments': 'Carregar mais comentários',
    'Add a comment': 'Adicione um comentário',
    'Add a public comment': 'Adicione um comentário público',
    'Post': 'Publicar',
    'Hearted by video creator': 'Marcado com coração pelo criador do vídeo',
    'Favorite': 'Favorito',
    'Rate': 'Avaliar',
    'Your rating': 'Sua avaliação',
    'Live Chat': 'Chat ao vivo',
    'Live chat': 'Chat ao vivo',
    'Video File': 'Arquivo de vídeo',
    'File 1': 'Arquivo 1',
    'Audio track': 'Faixa de áudio',
    'Subtitles': 'Legendas',
    'Video unavailable': 'Vídeo indisponível',
    'This video is unavailable.': 'Este vídeo não está disponível.',
    'This video is private.': 'Este vídeo é particular.',
    'Age-restricted video': 'Vídeo com restrição de idade',
    'No description available.': 'Nenhuma descrição disponível.',

    // ── Player ─────────────────────────────────────────────────────────────
    'Play (k)': 'Reproduzir (k)',
    'Pause': 'Pausar',
    'Mute': 'Desativar som',
    'Unmute': 'Ativar som',
    'Volume': 'Volume',
    'Subtitles/closed captions': 'Legendas',
    'Subtitles/CC': 'Legendas',
    'Captions': 'Legendas',
    'Full screen': 'Tela inteira',
    'Exit full screen': 'Sair da tela inteira',
    'Theater mode': 'Modo teatro',
    'Default view': 'Visualização padrão',
    'Miniplayer': 'Miniplayer',
    'Replay': 'Assistir novamente',
    'Playback speed': 'Velocidade da reprodução',
    'Quality': 'Qualidade',
    'Auto': 'Automático',
    'Normal': 'Normal',
    'Off': 'Desativado',
    'On': 'Ativado',
    'Annotations': 'Anotações',
    'Loop': 'Repetir',
    'Autoplay': 'Reprodução automática',
    'Autoplay is on': 'A reprodução automática está ativada',
    'Autoplay is off': 'A reprodução automática está desativada',
    'When autoplay is enabled, a suggested video will automatically play next.':
      'Quando a reprodução automática está ativada, um vídeo sugerido será reproduzido automaticamente em seguida.',
    'Skip Ad': 'Pular anúncio',
    'Skip Ads': 'Pular anúncios',
    'Ad': 'Anúncio',
    'Visit advertiser': 'Visitar anunciante',
    'Copy link': 'Copiar link',
    'Copy video URL': 'Copiar URL do vídeo',
    'Copy video URL at current time': 'Copiar URL do vídeo no horário atual',
    'Copy embed code': 'Copiar código de incorporação',
    'Copy debug info': 'Copiar informações de depuração',
    'Report playback issue': 'Denunciar problema de reprodução',
    'Stats for nerds': 'Estatísticas para nerds',
    'Watch on YouTube': 'Assistir no YouTube',
    "If playback doesn't begin shortly, try restarting your device.":
      'Se a reprodução não começar em instantes, tente reiniciar o dispositivo.',

    // ── Resultados de pesquisa e filtros ───────────────────────────────────
    'Search results for': 'Resultados da pesquisa para',
    'Filters': 'Filtros',
    'Filter': 'Filtrar',
    'Clear filters': 'Limpar filtros',
    'Upload date': 'Data de envio',
    'Type': 'Tipo',
    'Video': 'Vídeo',
    'Channel': 'Canal',
    'Playlist': 'Playlist',
    'Movie': 'Filme',
    'Show': 'Programa',
    'Duration': 'Duração',
    'Short (< 4 minutes)': 'Curto (< 4 minutos)',
    'Long (> 20 minutes)': 'Longo (> 20 minutos)',
    'Features': 'Recursos',
    'Purchased': 'Comprados',
    'Relevance': 'Relevância',
    'Rating': 'Classificação',
    'View count': 'Contagem de visualizações',
    'No results found': 'Nenhum resultado encontrado',
    'Search Channel': 'Pesquisar canal',
    'Search channel': 'Pesquisar canal',
    'Filter by Setting Name': 'Filtrar por nome da configuração',

    // ── Feed de atividade (melhor esforço) ─────────────────────────────────
    'uploaded a video': 'enviou um vídeo',
    'added a video to a playlist': 'adicionou um vídeo a uma playlist',
    'liked a video': 'marcou um vídeo como gostei',
    'recommended a video': 'recomendou um vídeo',
    'shared a video': 'compartilhou um vídeo',
    'Feed': 'Feed'
  };

  /* ═══════════════════════════════════════════════════════════════════════════
   *  3. DICIONÁRIO DO STARTUBE  (janela de configurações, popups, botões)
   *  Nomes próprios (Hitchhiker, Polymer, Cosmic Panda, Amsterdam, Aozora,
   *  Stargazer, V3, Channels3/4, watch7/8/10…) permanecem em inglês de propósito.
   * ═════════════════════════════════════════════════════════════════════════ */
  const DICT_STARTUBE = {
    // ── Janela / menus ─────────────────────────────────────────────────────
    'StarTube Settings': 'Configurações do StarTube',
    'V3 Settings': 'Configurações do V3',
    'V3 settings': 'Configurações do V3',
    'Open V3 Settings': 'Abrir configurações do V3',
    'Return to V3': 'Voltar ao V3',
    'Show all settings': 'Mostrar todas as configurações',
    'Reset config': 'Redefinir configurações',
    'Reset StarTube config': 'Redefinir configurações do StarTube',
    'Are you sure you want to reset all your StarTube settings?':
      'Tem certeza de que deseja redefinir todas as configurações do StarTube?',
    'Turn off all StarTube options': 'Desativar todas as opções do StarTube',
    'Turn off all StarTube options (will not affect locked settings)':
      'Desativar todas as opções do StarTube (não afeta as configurações bloqueadas)',
    'Locked settings': 'Configurações bloqueadas',
    'Unlocked settings': 'Configurações desbloqueadas',
    'Lock setting': 'Bloquear configuração',
    'This setting is locked. Click to unlock it.': 'Esta configuração está bloqueada. Clique para desbloqueá-la.',
    'Feature is never coming.': 'Este recurso nunca virá.',
    'Sit tight! Feature is coming soon™': 'Aguarde! Este recurso chegará em breve™',
    'Update/Reinstall StarTube': 'Atualizar/Reinstalar o StarTube',
    'Update or reinstall StarTube (via GitHub)': 'Atualizar ou reinstalar o StarTube (via GitHub)',
    'StarTube Version': 'Versão do StarTube',
    'Release Channel': 'Canal de lançamento',
    'Release Type': 'Tipo de lançamento',
    'StarTube save files': 'Arquivos de configuração do StarTube',
    'Upload StarTube Config JSON': 'Enviar JSON de configuração do StarTube',
    'Download StarTube Config JSON': 'Baixar JSON de configuração do StarTube',
    'Use this JSON': 'Usar este JSON',
    'Config overview': 'Visão geral da configuração',
    'Config is from the channel': 'A configuração é do canal',
    'Config is from StarTube version': 'A configuração é da versão do StarTube',
    'The Changelog Has Moved': 'O changelog foi movido',
    "See what's new in StarTube in the \"StarTube\" tab of the StarTube Settings window.":
      'Veja as novidades do StarTube na aba "StarTube" da janela de Configurações do StarTube.',
    'Close this update popup': 'Fechar este pop-up de atualização',
    'Download V3': 'Baixar o V3',
    'V3 is temporarily disabled': 'O V3 está temporariamente desativado',
    "StarTube doesn't work without V3": 'O StarTube não funciona sem o V3',
    "StarTube doesn't work in this state. Reload the page to return to V3.":
      'O StarTube não funciona neste estado. Recarregue a página para voltar ao V3.',
    "Vorapis 2013 (V3) is a browser extension that brings back the 2013 YouTube layout. To use StarTube, you'll need to install V3 first.":
      'O Vorapis 2013 (V3) é uma extensão de navegador que traz de volta o layout do YouTube de 2013. Para usar o StarTube, você precisará instalar o V3 primeiro.',
    'Your changes were automatically saved. Refresh the page for them to apply.':
      'Suas alterações foram salvas automaticamente. Atualize a página para que sejam aplicadas.',
    'Your current layout/watch layout combination may not work as intended.':
      'Sua combinação atual de layout/layout de exibição pode não funcionar como esperado.',
    'The Enhancer for YouTube extension is not supported and will cause issues.':
      'A extensão Enhancer for YouTube não é compatível e causará problemas.',
    'Note that Advanced options are deprecated and in the process of being removed.':
      'Note que as opções avançadas estão obsoletas e estão sendo removidas.',
    'Advanced settings. If you change a setting here, you will most likely need to lock it, or else the setting will be overwritten.':
      'Configurações avançadas. Se você alterar uma configuração aqui, provavelmente precisará bloqueá-la, ou ela será sobrescrita.',
    'Click here to view this page in the new channels layout.':
      'Clique aqui para ver esta página no novo layout de canais.',
    "You won't be able to interact with this page on this layout.":
      'Você não poderá interagir com esta página neste layout.',
    'General site layout options.': 'Opções gerais de layout do site.',
    'Updates every 5 minutes': 'Atualiza a cada 5 minutos',
    'Analytics': 'Analytics',
    'Edit video': 'Editar vídeo',
    'Watch Page': 'Página de exibição',
    'Watch page': 'Página de exibição',
    'Channel page': 'Página do canal',
    'Subscriptions page': 'Página de inscrições',
    'Topbar': 'Barra superior',
    'Misc': 'Diversos',
    'Advanced': 'Avançado',
    'Layout': 'Layout',
    'Player': 'Player',
    'Site': 'Site',
    'Site Font': 'Fonte do site',

    // ── Rótulos de campos (usados com ':' no final) ────────────────────────
    'Videos being watched': 'Vídeos sendo assistidos',

    // ── Seções e opções ────────────────────────────────────────────────────
    'Alternate universe 2015-2017-ish layout': 'Layout de universo alternativo, algo como 2015–2017',
    'Choose your layout normally.': 'Escolha seu layout normalmente.',
    'Example if you watch a video from 2020, the layout will automatically switch to the 2020 layout.':
      'Exemplo: se você assistir a um vídeo de 2020, o layout mudará automaticamente para o de 2020.',
    'Example: if you watch a video from 2020, the layout will automatically switch to the 2020 layout.':
      'Exemplo: se você assistir a um vídeo de 2020, o layout mudará automaticamente para o de 2020.',
    'For advanced users': 'Para usuários avançados',
    'Star ratings, title on top, description on right': 'Avaliações por estrelas, título no topo, descrição à direita',
    'Title on top': 'Título no topo',
    'Skybird (Custom layout)': 'Skybird (layout personalizado)',
    'Alternate recommended feed page': 'Página alternativa do feed de recomendados',
    'Ambient Mode': 'Modo ambiente',
    'Apps Button': 'Botão de apps',
    'Auto expand subscriptions on guide': 'Expandir inscrições automaticamente no guia',
    'Breaks theater mode': 'Quebra o modo teatro',
    'Channel Version': 'Versão do canal',
    'Clickable channel names on related videos': 'Nomes de canais clicáveis nos vídeos relacionados',
    'Colorful Channels': 'Canais coloridos',
    'Config Window UI Density': 'Densidade da interface da janela de configurações',
    'Favicon select': 'Seleção de favicon',
    'Gbar Version': 'Versão da Gbar',
    'Guide Always Pinned': 'Guia sempre fixado',
    'Guide item link': 'Link dos itens do guia',
    'Highlight newly added settings': 'Destacar configurações recém-adicionadas',
    'Homepage (https//www.youtube.com/) Redirect': 'Redirecionamento da página inicial (https//www.youtube.com/)',
    'Layout Mode': 'Modo de layout',
    'Layout Select': 'Seleção de layout',
    'Logo Link': 'Link do logotipo',
    'Loop videos by default': 'Repetir vídeos por padrão',
    'Outline icons': 'Ícones de contorno',
    'Player Size': 'Tamanho do player',
    'Player Version': 'Versão do player',
    'Player loading icon': 'Ícone de carregamento do player',
    'Related Grid': 'Grade de relacionados',
    'Related Tabs': 'Abas de relacionados',
    'Related video size': 'Tamanho dos vídeos relacionados',
    'Rounded Player': 'Player arredondado',
    'Rounded Thumbnails': 'Miniaturas arredondadas',
    'Show dates on related videos': 'Mostrar datas nos vídeos relacionados',
    'Super Scaled UI': 'Interface super ampliada',
    'Upload Button': 'Botão de envio',
    'Watch Layout': 'Layout de exibição',
    'On for 2021 and later layouts': 'Ativado nos layouts de 2021 em diante',
    'Enabled on Amsterdam layouts in dark mode.': 'Ativado nos layouts Amsterdam no modo escuro.',
    'Classic will be used on layouts from before 2018.': 'O Clássico será usado em layouts anteriores a 2018.',

    // ── Descrições das opções (desc:) ──────────────────────────────────────
    '(For the adaptive layout) Use 2024 Hitchhiker for videos uploaded in 2024 and 2025.':
      '(Para o layout adaptativo) Usa o Hitchhiker 2024 para vídeos enviados em 2024 e 2025.',
    "Add timestamps to playlist videos on the watch page, which mimicks CustomTube's playlist styling":
      'Adiciona marcações de tempo aos vídeos da playlist na página de exibição, imitando o estilo de playlist do CustomTube',
    "Always show the the date on Channels3's homepage videos.":
      'Sempre mostra a data nos vídeos da página inicial do Channels3.',
    "Never show the the date on Channels3's homepage videos.":
      'Nunca mostra a data nos vídeos da página inicial do Channels3.',
    "Show the timestamp on Channels3's homepage thumbnails.":
      'Mostra a marcação de tempo nas miniaturas da página inicial do Channels3.',
    'Centers the searchbar. Intended to be used with the Polymer layout recreation.':
      'Centraliza a barra de pesquisa. Feito para ser usado com a recriação do layout Polymer.',
    'Early 2013 guide styling': 'Estilo do guia do início de 2013',
    'Early 2013 like to dislike bar and icons': 'Barra de gostei/não gostei e ícones do início de 2013',
    'Early 2013 subscribe button': 'Botão de inscrição do início de 2013',
    'Early 2013 video title': 'Título de vídeo do início de 2013',
    'Forces the site to have a consistent width of 970 pixels. Center alignment required.':
      'Força o site a ter uma largura constante de 970 pixels. Requer alinhamento centralizado.',
    'Hide YouTube Doodles because they break the styling of the logo on some layouts.':
      'Oculta os Doodles do YouTube porque eles quebram o estilo do logotipo em alguns layouts.',
    'If V3 is disabled or not installed, StarTube will display a banner urging the user to install it.':
      'Se o V3 estiver desativado ou não instalado, o StarTube exibirá um banner pedindo ao usuário que o instale.',
    'If expStaticSite is enabled, the non-flexwatch (360p) player will be forced on.':
      'Se expStaticSite estiver ativado, o player não flexwatch (360p) será forçado.',
    'Make the guide act like it did in 2015 onwards, removing the flyouts. Requires APPBAR_GUIDE_SCROLL to be disabled.':
      'Faz o guia se comportar como de 2015 em diante, removendo os menus flutuantes. Requer que APPBAR_GUIDE_SCROLL esteja desativado.',
    'Make the guide look like it did in late 2015 onwards, also changes stuff like What to Watch to Home':
      'Faz o guia ter a aparência do final de 2015 em diante; também troca itens como "O que assistir" por "Página inicial"',
    'Makes 2017 Hitchhiker the newest possible layout selected by the adaptive layout. For example, a video uploaded in 2024 will give you the 2017 layout.':
      'Faz do Hitchhiker 2017 o layout mais recente que o layout adaptativo pode selecionar. Por exemplo, um vídeo enviado em 2024 resultará no layout de 2017.',
    'Makes 2018-2020 Hitchhiker the newest possible layout selected by the adaptive layout. For example, a video uploaded in 2024 will give you the 2018 layout.':
      'Faz do Hitchhiker 2018–2020 o layout mais recente que o layout adaptativo pode selecionar. Por exemplo, um vídeo enviado em 2024 resultará no layout de 2018.',
    'Makes 2022 Polymer the newest possible layout selected by the adaptive layout. For example, a video uploaded in 2024 will give you the 2022 layout.':
      'Faz do Polymer 2022 o layout mais recente que o layout adaptativo pode selecionar. Por exemplo, um vídeo enviado em 2024 resultará no layout de 2022.',
    'Makes the Polymer watch layouts use a plus icon for the add-to/save button.':
      'Faz os layouts de exibição Polymer usarem um ícone de mais no botão adicionar a/salvar.',
    'Makes the Polymer watch layouts use lowercase buttons.':
      'Faz os layouts de exibição Polymer usarem botões em letras minúsculas.',
    "Makes the Polymer watch layouts' save/addto button show the icon only.":
      'Faz o botão salvar/adicionar a dos layouts de exibição Polymer mostrar apenas o ícone.',
    "Makes the Polymer watch layouts' share button show the icon only.":
      'Faz o botão compartilhar dos layouts de exibição Polymer mostrar apenas o ícone.',
    'Makes the X share option use the modern icon, as opposed to the pre-2023 icon.':
      'Faz a opção de compartilhar no X usar o ícone moderno, em vez do ícone anterior a 2023.',
    'Makes the description work more like it does in watch7, and removes the Description tab.':
      'Faz a descrição funcionar mais como no watch7 e remove a aba Descrição.',
    'Makes the guide only appear on feeds (such as subscriptions page) (center alignment required)':
      'Faz o guia aparecer apenas nos feeds (como a página de inscrições) (requer alinhamento centralizado)',
    "Makes the guide's structure similar to the Cosmic Panda one, with the browse channels button being on top for example.":
      'Faz a estrutura do guia ser semelhante à do Cosmic Panda, com o botão Procurar canais no topo, por exemplo.',
    'Makes the homepage videos really big.': 'Deixa os vídeos da página inicial bem grandes.',
    'Makes the site use Cosmic Panda styled buttons': 'Faz o site usar botões no estilo Cosmic Panda',
    'Makes the site use the Cosmic Panda background image': 'Faz o site usar a imagem de fundo do Cosmic Panda',
    'Makes the topbar pfp round like it was in 2016 onwards':
      'Deixa a foto de perfil da barra superior redonda, como de 2016 em diante',
    'Material search bar from 2016 Polymer, and some Hitchhiker experiements.':
      'Barra de pesquisa Material do Polymer de 2016 e alguns experimentos do Hitchhiker.',
    'More tooltips when hovering over buttons': 'Mais dicas de ferramenta ao passar o mouse sobre os botões',
    'Moves like and dislike counts to the buttons.': 'Move as contagens de gostei e não gostei para os botões.',
    "Only meant to be used with v3's regular 2013 guide.": 'Feito para ser usado apenas com o guia regular de 2013 do V3.',
    'Red border around currently playing video. From 2014-2015 ish.':
      'Borda vermelha ao redor do vídeo em reprodução. De 2014–2015, mais ou menos.',
    "Remove the 'More' button in favor of showing all buttons at once. NOTE V3's built-in Watch8 option would best be disabled.":
      'Remove o botão "Mais" para mostrar todos os botões de uma vez. OBS.: o ideal é desativar a opção Watch8 integrada do V3.',
    "Remove the 'play on TV' button that appears in Chromium based browsers.":
      'Remove o botão "reproduzir na TV" que aparece em navegadores baseados no Chromium.',
    'Removes the guide (center alignment required)': 'Remove o guia (requer alinhamento centralizado)',
    'Removes the videos link on watch7, watch8, and the related tabs.':
      'Remove o link de vídeos no watch7, no watch8 e nas abas de relacionados.',
    'Show the 2.6.0 update card.': 'Mostra o card de atualização da versão 2.6.0.',
    'Show the V3 settings and StarTube settings buttons on the Polymer account menu.':
      'Mostra os botões de configurações do V3 e do StarTube no menu de conta do Polymer.',
    'Show the V3 settings and StarTube settings buttons on the account menu.':
      'Mostra os botões de configurações do V3 e do StarTube no menu de conta.',
    'Show the V3 settings button on the create menu.': 'Mostra o botão de configurações do V3 no menu de criação.',
    'Taller search bar from certain eras of Polymer.': 'Barra de pesquisa mais alta de certas épocas do Polymer.',
    'The channel background will repeat horizontally. Use with expChannels3BGVericalRepeat to make it repeat in all directions.':
      'O plano de fundo do canal se repetirá horizontalmente. Use com expChannels3BGVericalRepeat para repeti-lo em todas as direções.',
    'The channel background will repeat vertically. Use with expChannels3BGHorizontalRepeat to make it repeat in all directions.':
      'O plano de fundo do canal se repetirá verticalmente. Use com expChannels3BGHorizontalRepeat para repeti-lo em todas as direções.',
    'Use Aozora comments.': 'Usa os comentários do Aozora.',
    'Use Cosmic Panda comments.': 'Usa os comentários do Cosmic Panda.',
    'Use Late 2015-Onwards share icon in watch8': 'Usa o ícone de compartilhar do final de 2015 em diante no watch8',
    "Use YouTube's Ringo2 rebrand, which makes the logo slightly pink. Also applies the ringo2 coloring to red buttons and other red elements.":
      'Usa o rebranding Ringo2 do YouTube, que deixa o logotipo levemente rosado. Também aplica a coloração do Ringo2 a botões vermelhos e outros elementos vermelhos.',
    'Use the 2015-2017 logo.': 'Usa o logotipo de 2015–2017.',
    'Use the Aozora search layout, used from 2010-Early 2012.':
      'Usa o layout de pesquisa Aozora, usado de 2010 ao início de 2012.',
    'Use the Ringo (2017-2024) logo, or the Ringo2 (2024-present) logo if you have expRingo2 enabled. Also makes many UI elements a brighter red.':
      'Usa o logotipo Ringo (2017–2024) ou o Ringo2 (2024–atual) se expRingo2 estiver ativado. Também deixa muitos elementos da interface em um vermelho mais vivo.',
    'Use the black (or white in dark mode) subscribe button from Late 2022 onwards.':
      'Usa o botão de inscrição preto (ou branco no modo escuro) do final de 2022 em diante.',
    'Use the old Google+ notification square instead of the bell.':
      'Usa o antigo quadrado de notificações do Google+ em vez do sino.',
    'Use the pre-2012 logo. Designed for the Hitchhiker layouts only.':
      'Usa o logotipo anterior a 2012. Feito apenas para os layouts Hitchhiker.',
    'Use the red to pink gradients for stuff like the progessbar.':
      'Usa os gradientes de vermelho para rosa em itens como a barra de progresso.',
    'Use the rounded searchbar from Late 2022 onwards.': 'Usa a barra de pesquisa arredondada do final de 2022 em diante.',
    'Use the rounded subscribe button from Late 2022 onwards.':
      'Usa o botão de inscrição arredondado do final de 2022 em diante.',
    'Use the topbar shadow, which was used from 2016-2019 in Polymer.':
      'Usa a sombra da barra superior, usada de 2016 a 2019 no Polymer.',
    'Watch10 like and dislike buttons will be together instead of separate.':
      'Os botões de gostei e não gostei do Watch10 ficarão juntos, em vez de separados.',
    'Add highlights to settings newly added to StarTube. This setting is always highlighted for demonstration purposes. (This setting will apply without refreshing the page)':
      'Adiciona destaque às configurações recém-adicionadas ao StarTube. Esta configuração fica sempre destacada para fins de demonstração. (Esta configuração é aplicada sem atualizar a página)',
    'Choose the set of player sizes to use across different resolutions.':
      'Escolha o conjunto de tamanhos de player a usar em diferentes resoluções.',
    'Choose the size of buttons and text in this menu. (This setting will apply without refreshing the page)':
      'Escolha o tamanho dos botões e do texto neste menu. (Esta configuração é aplicada sem atualizar a página)',
    'Choose what font is used on the page. Note that certain elements will be unaffected, such as the YouTube Sans elements on the Amsterdam layouts.':
      'Escolha a fonte usada na página. Note que alguns elementos não serão afetados, como os elementos YouTube Sans nos layouts Amsterdam.',
    'Choose what kind of apps button appears on the topbar. Only works with 2014 and later.':
      'Escolha que tipo de botão de apps aparece na barra superior. Funciona apenas de 2014 em diante.',
    'Choose what kind of upload button appears on the topbar. Only works with 2014 and later.':
      'Escolha que tipo de botão de envio aparece na barra superior. Funciona apenas de 2014 em diante.',
    'Choose whether channel links on the guide (left sidebar) take you to their channel, or their feed. [This setting just changes the existing V3 setting GUIDE_NAVIGATE_TO_CHANNEL_FEED.]':
      'Escolha se os links de canais no guia (barra lateral esquerda) levam ao canal ou ao feed dele. [Esta configuração apenas altera a configuração existente do V3 GUIDE_NAVIGATE_TO_CHANNEL_FEED.]',
    'Choose whether or not video thumbnails are given rounded corners.':
      'Escolha se as miniaturas de vídeo terão cantos arredondados.',
    'Choose whether the non-fullscreen player has rounded corners.':
      'Escolha se o player fora do modo de tela inteira terá cantos arredondados.',
    'Choose whether to use List or Grid view for subscriptions by default.':
      'Escolha se a visualização em lista ou em grade será usada por padrão nas inscrições.',
    "Choose which little icon appears on the tabs. Note that these don't work 100% of the time.":
      'Escolha qual ícone pequeno aparece nas abas. Note que nem sempre eles funcionam.',
    'Choose which page the YouTube logo links to.': 'Escolha para qual página o logotipo do YouTube leva.',
    'Give the topbar this cool blurred transparency effect. Works on layouts from 2014 and later.':
      'Dá à barra superior este efeito legal de transparência desfocada. Funciona em layouts de 2014 em diante.',
    'Keep the guide visible on all pages, including the watch page. Only affects layouts from 2014 and later.':
      'Mantém o guia visível em todas as páginas, inclusive na página de exibição. Afeta apenas layouts de 2014 em diante.',
    'Make videos loop by default. You can still disable loop like normal. Convenient for people who like to listen to music on repeat.':
      'Faz os vídeos se repetirem por padrão. Você ainda pode desativar a repetição normalmente. Prático para quem gosta de ouvir música em repetição.',
    'Makes 2014 onwards layouts work better on screens above 1920x1080, namely 2560x1440.':
      'Faz os layouts de 2014 em diante funcionarem melhor em telas acima de 1920x1080, como 2560x1440.',
    'Makes the rest of the page use the colors of the channel banner. Only works with Channels4.':
      'Faz o restante da página usar as cores do banner do canal. Funciona apenas com o Channels4.',
    "Sticks to the basic V3 player sizes. If you don't want bugs, use this":
      'Mantém os tamanhos de player básicos do V3. Se você não quer bugs, use esta opção',
    'The black bar that used to appear at the top of Google pages before 2014-ish.':
      'A barra preta que aparecia no topo das páginas do Google antes de 2014, mais ou menos.',
    'The colors of the video bleed out of the player.': 'As cores do vídeo se espalham para fora do player.',
    'When the page first loads, have the subscriptions already expanded.':
      'Quando a página carrega, deixa as inscrições já expandidas.',
    'Choose whether channel links on the guide take you to their channel, or their feed.':
      'Escolha se os links de canais no guia levam ao canal ou ao feed dele.',

    // ── Changelog ──────────────────────────────────────────────────────────
    "-Fixed 'now playing' overlay on related tabs videos tab when not using alt-watch9":
      '-Corrigida a sobreposição "reproduzindo agora" na aba de vídeos das abas de relacionados quando não se usa o alt-watch9',
    '-Fixed not being able to use channel videos sort on channels3':
      '-Corrigida a impossibilidade de usar a ordenação de vídeos do canal no channels3',
    '-Fixed not being able to use channel videos sort on related tabs videos tab':
      '-Corrigida a impossibilidade de usar a ordenação de vídeos do canal na aba de vídeos das abas de relacionados',
    '-Fixed not being able to use the channel videos tab on channels3':
      '-Corrigida a impossibilidade de usar a aba de vídeos do canal no channels3',
    "-Fixed the issue where you couldn't delete individual videos from watch history":
      '-Corrigido o problema que impedia excluir vídeos individuais do histórico de exibição',

    // ── Complementos (changelog, descrições e fragmentos) ─────────────────
    "\"Search\" text on searchbar": "Texto \"Pesquisar\" na barra de pesquisa",
    "-Added 2010-2011 player style": "-Adicionado o estilo de player de 2010–2011",
    "-Added Ambient Mode": "-Adicionado o Modo ambiente",
    "-Added Hype item to guide on 2016 and later": "-Adicionado o item Hype ao guia de 2016 em diante",
    "-Added actual 2024 layout option": "-Adicionada a opção de layout 2024 de verdade",
    "-Added option to choose to use https://www.youtube.com/feed/recommended_for_you in place of https://www.youtube.com/feed/what_to_watch/recommended, as some people experience issues with the latter.": "-Adicionada opção para usar https://www.youtube.com/feed/recommended_for_you no lugar de https://www.youtube.com/feed/what_to_watch/recommended, pois algumas pessoas têm problemas com este último.",
    "-Fixed 2008-2009 search bars and 2008 search button using the wrong font on macOS": "-Corrigidas as barras de pesquisa de 2008–2009 e o botão de pesquisa de 2008 usando a fonte errada no macOS",
    "-Fixed 2012 guide having white bars on it on low resolutions": "-Corrigido o guia de 2012 com barras brancas em resoluções baixas",
    "-Fixed Mid 2016 having large size related videos, making it the same as Late 2016": "-Corrigido o Mid 2016 com vídeos relacionados grandes, deixando-o igual ao Late 2016",
    "-Fixed Pale Moon support": "-Corrigido o suporte ao Pale Moon",
    "-Fixed Watch7 icon issue, where icons would be gone in base V3 if you disabled StarTube": "-Corrigido o problema dos ícones do Watch7, em que os ícones sumiam no V3 puro se você desativasse o StarTube",
    "-Fixed comment spacing in Hitchhiker layouts (caused by comment thread update)": "-Corrigido o espaçamento dos comentários nos layouts Hitchhiker (causado pela atualização das threads de comentários)",
    "-Fixed featured playlists not showing up on channels3": "-Corrigidas as playlists em destaque que não apareciam no channels3",
    "-Fixed lohp video being too big": "-Corrigido o vídeo do lohp grande demais",
    "-Fixed related videos title height on Polymer and Amsterdam layouts": "-Corrigida a altura do título dos vídeos relacionados nos layouts Polymer e Amsterdam",
    "-Fixed rounded player setting applying in fullscreen": "-Corrigida a configuração de player arredondado sendo aplicada em tela inteira",
    "-Fixed search filters not showing properly on various layouts (caused by a YouTube update)": "-Corrigidos os filtros de pesquisa que não apareciam corretamente em vários layouts (causado por uma atualização do YouTube)",
    "-Fixed some icons not showing up for UK users by hosting the images on GitHub": "-Corrigidos alguns ícones que não apareciam para usuários do Reino Unido, hospedando as imagens no GitHub",
    "-Improved 2012 dark mode": "-Melhorado o modo escuro de 2012",
    "-Minor code optimizations": "-Pequenas otimizações de código",
    "-Other fixes": "-Outras correções",
    "-Other fixes and improvements": "-Outras correções e melhorias",
    "-Playlists are now way more accurate in the Polymer layouts": "-As playlists agora estão bem mais precisas nos layouts Polymer",
    "-Related tabs videos tab now shows a \"Now playing\" overlay on the current video": "-A aba de vídeos das abas de relacionados agora mostra uma sobreposição \"Reproduzindo agora\" no vídeo atual",
    "-Removed the embed player option, as it is no longer supported by V3": "-Removida a opção de player incorporado, pois não é mais compatível com o V3",
    "-The footer on the Polymer layouts is now on the guide": "-O rodapé dos layouts Polymer agora fica no guia",
    "-The warning banner that StarTube gives on regular YouTube has been redsigned": "-O banner de aviso que o StarTube exibe no YouTube normal foi redesenhado",
    "-This changelog can now be expanded and collapsed": "-Este changelog agora pode ser expandido e recolhido",
    "-This changelog has been reworked under the hood": "-Este changelog foi reformulado internamente",
    "Account Menu": "Menu da conta",
    "Added": "Adicionado",
    "All": "Todos",
    "All of the microconfigs that StarTube's presets and other options make use of. You can customize a lot here, but it can get confusing.": "Todas as microconfigurações que as predefinições e outras opções do StarTube utilizam. Você pode personalizar bastante aqui, mas pode ficar confuso.",
    "Always show the \"views\" text on the view count.": "Sempre mostra o texto \"visualizações\" na contagem de visualizações.",
    "Change \"About\" to \"Details\" on regular watch7.": "Troca \"Sobre\" por \"Detalhes\" no watch7 normal.",
    "Change \"About\" to \"Video info\" on regular watch7.": "Troca \"Sobre\" por \"Informações do vídeo\" no watch7 normal.",
    "Frosted Glass": "Vidro fosco",
    "Homepage (https://www.youtube.com/) Redirect": "Redirecionamento da página inicial (https://www.youtube.com/)",
    "Loading icon": "Ícone de carregamento",
    "Remove the 'More' button in favor of showing all buttons at once. NOTE: V3's built-in Watch8 option would best be disabled.": "Remove o botão \"Mais\" para mostrar todos os botões de uma vez. OBS.: o ideal é desativar a opção Watch8 integrada do V3.",
    "Removes the \"by\" text on video elements.": "Remove o texto \"por\" nos elementos de vídeo.",
    "Removes the owner column from alt-watch9. Recommended if using \"expRelatedTabs\".": "Remove a coluna do proprietário do alt-watch9. Recomendado se você usa \"expRelatedTabs\".",
    "More accurate, but uses the custom player sizes, and therefore": "Mais preciso, mas usa os tamanhos de player personalizados e, portanto,",
    "breaks theater mode": "quebra o modo teatro",
    "on most layouts": "na maioria dos layouts",
    "Welcome to the StarTube Beta! Note that stability is not guaranteed with this release, and things can break. If you want to use the regular version of StarTube,": "Bem-vindo ao StarTube Beta! Note que a estabilidade não é garantida nesta versão e que coisas podem quebrar. Se você quiser usar a versão normal do StarTube,",
    "click here.": "clique aqui."
  };

  /* ═══════════════════════════════════════════════════════════════════════════
   *  4. SOBREPOSIÇÕES POR CONTEXTO
   *  Mesmo texto em inglês, tradução diferente conforme onde aparece.
   *  Aqui: no guia lateral o YouTube 2016 pt-BR dizia "Página inicial";
   *  nas abas de canal/feed continua "Início".  Remova o bloco para usar "Início" em tudo.
   * ═════════════════════════════════════════════════════════════════════════ */
  const CONTEXT_DICT = [
    {
      selector: '#guide, #guide-container, #appbar-guide-menu, [id$="-guide-item"], .guide-item',
      dict: { 'Home': 'Página inicial' }
    }
  ];

  /* ═══════════════════════════════════════════════════════════════════════════
   *  5. SEUS AJUSTES PESSOAIS  (prioridade máxima — edite à vontade)
   * ═════════════════════════════════════════════════════════════════════════ */
  const DICT_USER = {
    // 'Texto em inglês': 'Sua tradução',
  };

  /* ═══════════════════════════════════════════════════════════════════════════
   *  6. REGRAS REGEX CONTROLADAS  (sempre ancoradas ^...$ no texto inteiro do nó)
   *  Formato: [regex, função(match) → string|null, exigeDígito?]
   * ═════════════════════════════════════════════════════════════════════════ */
  const MON = { jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5, jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11 };
  const MON_ABBR_PT = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
  const MON_FULL_PT = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
  const MON_RE = '(Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|June?|July?|Aug(?:ust)?|Sep(?:t(?:ember)?)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\\.?';
  const DATE_MDY = new RegExp(MON_RE + '\\s+(\\d{1,2}),\\s+(\\d{4})', 'g');  // Jan 5, 2016
  const DATE_DMY = new RegExp('(\\d{1,2})\\s+' + MON_RE + '\\s+(\\d{4})', 'g'); // 5 Jan 2016
  const DATE_ONLY = new RegExp('^(?:' + MON_RE + '\\s+\\d{1,2},\\s+\\d{4}|\\d{1,2}\\s+' + MON_RE + '\\s+\\d{4})$', 'i');

  function monthPt(token) {
    const idx = MON[token.slice(0, 3).toLowerCase()];
    const isFull = token.length > 3 && !/^sept$/i.test(token);
    return (isFull ? MON_FULL_PT : MON_ABBR_PT)[idx];
  }
  // "Jan 5, 2016" → "5 de jan de 2016" ; "January 5, 2016" → "5 de janeiro de 2016"
  function datesToPt(s) {
    return s
      .replace(DATE_MDY, (m, mon, d, y) => `${+d} de ${monthPt(mon)} de ${y}`)
      .replace(DATE_DMY, (m, d, mon, y) => `${+d} de ${monthPt(mon)} de ${y}`);
  }

  // "1,234,567" → "1.234.567" ; "1.2M" → "1,2 mi" ; "3K" → "3 mil"
  function num(raw) {
    const m = /^([\d.,]+)\s?([KMB])?$/i.exec(raw.trim());
    if (!m) return { n: raw, unit: '' };
    const unit = (m[2] || '').toUpperCase();
    let n = m[1];
    if (unit) n = n.replace('.', ',');
    else if (n.indexOf(',') !== -1) n = n.replace(/,/g, '.');
    return { n, unit };
  }
  function withNoun(raw, sing, plur) {
    const { n, unit } = num(raw);
    const noun = raw.trim() === '1' ? sing : plur;
    if (unit === 'K') return `${n} mil ${noun}`;
    if (unit === 'M') return `${n} mi de ${noun}`;
    if (unit === 'B') return `${n} bi de ${noun}`;
    return `${n} ${noun}`;
  }
  const plain = (raw) => { const { n, unit } = num(raw); return n + (unit === 'K' ? ' mil' : unit === 'M' ? ' mi' : unit === 'B' ? ' bi' : ''); };

  const COUNT = '([\\d.,]+\\s?[KMB]?)';
  const countRule = (word, sing, plur) =>
    [new RegExp('^' + COUNT + '\\s+' + word + '$', 'i'), (m) => withNoun(m[1], sing, plur), true];

  const PUB_PREFIX = {
    'published': 'Publicado em', 'uploaded': 'Enviado em', 'added': 'Adicionado em', 'premiered': 'Estreou em',
    'streamed live': 'Transmitido ao vivo em', 'started streaming': 'Transmissão iniciada em',
    'last updated': 'Última atualização em', 'updated': 'Atualizado em', 'joined': 'Ingressou em'
  };
  const AGO_PREFIX = {
    'streamed live': 'Transmitido ao vivo', 'streamed': 'Transmitido', 'premiered': 'Estreou', 'updated': 'Atualizado',
    'uploaded': 'Enviado', 'published': 'Publicado', 'added': 'Adicionado', 'started streaming': 'Transmissão iniciada'
  };
  const UNITS = {
    second: ['segundo', 'segundos'], minute: ['minuto', 'minutos'], hour: ['hora', 'horas'], day: ['dia', 'dias'],
    week: ['semana', 'semanas'], month: ['mês', 'meses'], year: ['ano', 'anos']
  };
  const PFX = 'Published|Uploaded|Added|Premiered|Streamed live|Streamed|Started streaming|Updated';

  const RULES = [
    // contagens
    countRule('views?', 'visualização', 'visualizações'),
    countRule('subscribers?', 'inscrito', 'inscritos'),
    countRule('videos?', 'vídeo', 'vídeos'),
    countRule('comments?', 'comentário', 'comentários'),
    countRule('(?:replies|reply)', 'resposta', 'respostas'),
    [/^No views$/i, () => 'Nenhuma visualização'],
    [/^No subscribers$/i, () => 'Nenhum inscrito'],
    [/^([\d.,]+\s?[KMB]?)\s+watching(\s+now)?$/i, (m) => `${plain(m[1])} assistindo${m[2] ? ' agora' : ''}`, true],
    [/^(\d+)\s+of\s+(\d+)$/i, (m) => `${m[1]} de ${m[2]}`, true],
    [/^Ad\s+(\d+)\s+of\s+(\d+)$/i, (m) => `Anúncio ${m[1]} de ${m[2]}`, true],

    // comentários
    [/^Comments\s*[•·]\s*([\d.,]+\s?[KMB]?)$/i, (m) => `Comentários • ${plain(m[1])}`, true],
    [/^Comments\s*\(([\d.,]+\s?[KMB]?)\)$/i, (m) => `Comentários (${plain(m[1])})`, true],
    [/^All Comments\s*\(([\d.,]+\s?[KMB]?)\)$/i, (m) => `Todos os comentários (${plain(m[1])})`, true],
    [/^View all ([\d.,]+) replies$/i, (m) => `Ver todas as ${plain(m[1])} respostas`, true],
    [/^View (\d+) repl(?:y|ies)$/i, (m) => `Ver ${m[1]} ${m[1] === '1' ? 'resposta' : 'respostas'}`, true],

    // datas e tempo
    [new RegExp('^(Published|Uploaded|Added|Premiered|Streamed live|Started streaming|Last updated|Updated|Joined)(?: on)? (.+)$', 'i'),
      (m) => {
        const rest = datesToPt(m[2]);
        return rest === m[2] ? null : `${PUB_PREFIX[m[1].toLowerCase()]} ${rest}`;
      }, true],
    [DATE_ONLY, (m) => datesToPt(m[0]), true],
    [new RegExp('^(?:(' + PFX + ') )?(\\d+) (second|minute|hour|day|week|month|year)s? ago$', 'i'),
      (m) => {
        const u = UNITS[m[3].toLowerCase()];
        const t = `há ${m[2]} ${m[2] === '1' ? u[0] : u[1]}`;
        return m[1] ? `${AGO_PREFIX[m[1].toLowerCase()]} ${t}` : t;
      }, true],
    [new RegExp('^(' + PFX + ') (today|yesterday)$', 'i'),
      (m) => `${AGO_PREFIX[m[1].toLowerCase()]} ${m[2].toLowerCase() === 'today' ? 'hoje' : 'ontem'}`],

    // pesquisa
    [/^About ([\d.,]+) results?$/i, (m) => `Aproximadamente ${plain(m[1])} resultados`, true],
    [/^([\d.,]+) results?$/i, (m) => `${plain(m[1])} ${m[1] === '1' ? 'resultado' : 'resultados'}`, true],
    [/^Search results for (.+)$/i, (m) => `Resultados da pesquisa para ${m[1]}`],
    [/^Showing results for (.+)$/i, (m) => `Mostrando resultados para ${m[1]}`],
    [/^Search instead for (.+)$/i, (m) => `Pesquisar por ${m[1]}`],
    [/^Did you mean:? (.+)$/i, (m) => `Você quis dizer: ${m[1]}`],

    // inscrição
    [/^Subscribe to (.+)$/i, (m) => `Inscrever-se em ${m[1]}`],
    [/^Unsubscribe from (.+)$/i, (m) => `Cancelar inscrição em ${m[1]}`],
    [/^Subscribed to (.+)$/i, (m) => `Inscrito em ${m[1]}`],

    // StarTube
    [/^What's new in StarTube ([\d.]+)$/i, (m) => `Novidades do StarTube ${m[1]}`, true],
    [/^StarTube ([\d.]+) Changelog$/i, (m) => `Changelog do StarTube ${m[1]}`, true]
  ];

  /* ═══════════════════════════════════════════════════════════════════════════
   *  7. MOTOR DE TRADUÇÃO
   * ═════════════════════════════════════════════════════════════════════════ */
  const norm = (s) => s.replace(/[\u2018\u2019]/g, "'").replace(/\s+/g, ' ').trim();

  const MAP = new Map();   // exato (case-sensitive)
  const CI = new Map();    // exato (case-insensitive)
  function addDict(obj) {
    Object.keys(obj).forEach((k) => {
      const nk = norm(k);
      MAP.set(nk, obj[k]);
      CI.set(nk.toLowerCase(), obj[k]);
    });
  }
  addDict(DICT_PTBR);
  addDict(DICT_STARTUBE);
  addDict(DICT_USER);

  const CTX = CONTEXT_DICT.map((c) => ({
    sel: c.selector,
    map: new Map(Object.keys(c.dict).map((k) => [norm(k), c.dict[k]]))
  }));
  const CTX_KEYS = new Set();
  CTX.forEach((c) => c.map.forEach((v, k) => CTX_KEYS.add(k)));

  const lowerFirst = (s) => s.charAt(0).toLowerCase() + s.slice(1);
  function adaptCase(src, out) {
    if (/[A-Z]{2}/.test(src) && src === src.toUpperCase()) return out.toUpperCase();
    if (/^[a-z]/.test(src)) return lowerFirst(out);
    return out;
  }

  function resolve(core, el) {
    if (CTX_KEYS.has(core) && el) {
      for (const c of CTX) if (c.map.has(core) && el.closest(c.sel)) return c.map.get(core);
    }
    let r = MAP.get(core);
    if (r !== undefined) return r;
    r = CI.get(core.toLowerCase());
    if (r !== undefined) return adaptCase(core, r);
    if (core.length <= 160) {
      const hasDigit = /\d/.test(core);
      for (let i = 0; i < RULES.length; i++) {
        const rule = RULES[i];
        if (rule[2] && !hasDigit) continue;
        const m = rule[0].exec(core);
        if (m) {
          const out = rule[1](m);
          if (out != null) return adaptCase(core, out);
        }
      }
    }
    return null;
  }

  // sufixos tratados automaticamente: ":" "..." "…" e atalhos " (k)" / " (SHIFT+n)"
  const SUFFIX = /^(.*?)(\s*(?:\.{3}|\u2026|:)|\s+\([^()]{1,24}\))$/;
  const memo = new Map();

  function translate(str, el) {
    if (!str || str.length > CFG.MAX_TEXT_LEN) return null;
    const m = /^(\s*)([\s\S]*?)(\s*)$/.exec(str);
    const core = norm(m[2]);
    if (!core) return null;

    const useMemo = !CTX_KEYS.has(core);
    let res;
    if (useMemo && memo.has(core)) {
      res = memo.get(core);
    } else {
      res = resolve(core, el);
      if (res == null) {
        const s = SUFFIX.exec(core);
        if (s && s[1]) {
          const base = resolve(s[1], el);
          if (base != null) res = base + s[2];
        }
      }
      if (useMemo) {
        if (memo.size > 4000) memo.clear();
        memo.set(core, res == null ? null : res);
      }
    }
    return res == null ? null : m[1] + res + m[3];
  }

  /* ── Coleta de textos sem tradução (depuração) ── */
  let collecting = false;
  const missingSet = new Set();
  function noteMissing(v) {
    const t = norm(v);
    if (t.length < 3 || t.length > 90 || !/^[A-Za-z][A-Za-z0-9 ,.'!?&\-\/:()+%]*$/.test(t)) return;
    if (missingSet.size < 800) missingSet.add(t);
  }

  /* ── Adiamento para elementos que o StarTube lê do DOM ── */
  const firstSeen = new WeakMap();
  const deferScheduled = new Set();
  function isDeferred(el) {
    const host = el.closest(CFG.DEFER);
    if (!host) return false;
    const now = Date.now();
    let t = firstSeen.get(host);
    if (t === undefined) { t = now; firstSeen.set(host, now); }
    const wait = CFG.DEFER_MS - (now - t);
    if (wait <= 0) return false;
    if (!deferScheduled.has(host)) {
      deferScheduled.add(host);
      setTimeout(() => { deferScheduled.delete(host); enqueue(host); }, wait + 60);
    }
    return true;
  }

  /* ── Detector de "cabo de guerra" (outro script reescrevendo o mesmo nó em loop) ──
   *  Só conta quando o MESMO nó/elemento, que já traduzimos antes, é revertido várias
   *  vezes em poucos segundos. Cargas grandes e legítimas nunca ativam isto. */
  const fights = new WeakMap();
  function inFight(key) {
    const now = Date.now();
    let f = fights.get(key);
    if (!f || now - f.t > 2000) { f = { c: 0, t: now, until: f ? f.until : 0 }; fights.set(key, f); }
    if (now < f.until) return true;
    if (++f.c > 20) { f.until = now + 5000; f.c = 0; return true; }
    return false;
  }
  const attrTouched = new WeakSet();

  /* ── Processamento de nós ── */
  const seen = new WeakMap(); // nó de texto → último valor escrito por nós

  function doText(node, checkedExcluded) {
    const v = node.nodeValue;
    if (!v || !/[A-Za-z]/.test(v)) return;
    if (seen.get(node) === v) return;
    const parent = node.parentElement;
    if (!parent) return;
    if (!checkedExcluded && parent.closest(CFG.EXCLUDE)) return;
    if (isDeferred(parent)) return;
    const out = translate(v, parent);
    if (out != null && out !== v) {
      if (seen.has(node) && inFight(node)) return; // alguém reverteu o nosso texto várias vezes
      node.nodeValue = out;
      seen.set(node, out);
    } else if (collecting && out == null) {
      noteMissing(v);
    }
  }

  const BTN_INPUT = { submit: 1, button: 1, reset: 1 };
  function doAttrs(el) {
    if (!el.hasAttributes || !el.hasAttributes()) return;
    for (let i = 0; i < CFG.ATTRS.length; i++) {
      const a = CFG.ATTRS[i];
      const v = el.getAttribute(a);
      if (!v || !/[A-Za-z]/.test(v)) continue;
      const out = translate(v, el);
      if (out != null && out !== v) {
        if (attrTouched.has(el) && inFight(el)) continue;
        el.setAttribute(a, out);
        attrTouched.add(el);
      } else if (collecting && out == null) noteMissing(v);
    }
    if (el.tagName === 'INPUT' && BTN_INPUT[(el.type || '').toLowerCase()] && el.value) {
      const out = translate(el.value, el);
      if (out != null && out !== el.value) el.value = out;
    }
  }

  function walk(root) {
    const tw = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, {
      acceptNode(n) {
        if (n.nodeType === 1 && n.matches(CFG.EXCLUDE)) return NodeFilter.FILTER_REJECT; // poda a subárvore
        return NodeFilter.FILTER_ACCEPT;
      }
    });
    let n;
    while ((n = tw.nextNode())) {
      if (n.nodeType === 3) doText(n, true);
      else doAttrs(n);
    }
  }

  function processRoot(root) {
    if (!root || !root.isConnected) return;
    if (root.nodeType === 3) { doText(root, false); return; }
    if (root.nodeType !== 1) return;
    if (root.closest(CFG.EXCLUDE)) return;
    doAttrs(root);
    walk(root);
  }

  /* ── Fila com divisão de tempo (não trava a página) ── */
  const pending = new Set();
  const pendingAttr = new Set();
  let scheduled = false;

  function schedule(delay) {
    if (scheduled) return;
    scheduled = true;
    setTimeout(flush, delay == null ? CFG.FLUSH_DELAY : delay);
  }
  function enqueue(node) { pending.add(node); schedule(); }

  function flush() {
    scheduled = false;
    const t0 = performance.now();
    try {
      for (const el of pendingAttr) {
        pendingAttr.delete(el);
        if (el.isConnected && !el.closest(CFG.EXCLUDE)) doAttrs(el);
      }
      for (const n of pending) {
        pending.delete(n);
        try { processRoot(n); } catch (e) { /* um nó ruim não derruba o lote */ }
        if (performance.now() - t0 > CFG.SLICE_MS) break;
      }
    } finally {
      if (observer) observer.takeRecords(); // descarta as mutações causadas por nós mesmos
      if (pending.size || pendingAttr.size) schedule(16);
    }
  }

  /* ── MutationObserver ── */
  let observer = null;
  let observedBody = null;

  function onMutations(records) {
    for (let i = 0; i < records.length; i++) {
      const r = records[i];
      if (r.type === 'childList') {
        for (let j = 0; j < r.addedNodes.length; j++) {
          const n = r.addedNodes[j];
          if (n.nodeType !== 1 && n.nodeType !== 3) continue;
          if (n.parentNode && pending.has(n.parentNode)) continue; // pai já será varrido
          pending.add(n);
        }
      } else if (r.type === 'characterData') {
        pending.add(r.target);
      } else if (r.type === 'attributes') {
        pendingAttr.add(r.target);
      }
    }
    schedule();
  }

  function observe() {
    if (!document.body) return;
    if (observer) observer.disconnect();
    observer = observer || new MutationObserver(onMutations);
    observer.observe(document.body, {
      childList: true,
      subtree: true,
      characterData: true,
      attributes: true,
      attributeFilter: CFG.ATTRS
    });
    observedBody = document.body;
  }

  function fullScan() {
    if (!document.body) return;
    if (observedBody !== document.body) observe(); // body foi trocado → reata o observer
    pending.add(document.body);
    schedule(0);
  }

  /* ── Navegação SPA do YouTube / V3 ── */
  let navTimers = [];
  function onNav() {
    navTimers.forEach(clearTimeout);
    navTimers = [60, 400, 1200, 3500].map((t) => setTimeout(fullScan, t));
  }

  let started = false;
  function start() {
    if (started || !document.body) return;
    started = true;
    observe();
    fullScan();
    ['yt-navigate-finish', 'yt-page-data-updated', 'spfdone', 'popstate'].forEach((ev) => {
      window.addEventListener(ev, onNav, true);
      document.addEventListener(ev, onNav, true);
    });
    // O StarTube monta boa parte da interface depois do load → varreduras extras
    [500, 1500, 4000, 8000].forEach((t) => setTimeout(fullScan, t));
  }

  /* ── API de depuração/extensão (console) ── */
  window.StarTubePTBR = {
    version: '1.0.0',
    translate: (s) => translate(s, null),
    rescan: fullScan,
    collect: (on) => { collecting = on !== false; if (collecting) fullScan(); return collecting; },
    missing: () => Array.from(missingSet).sort(),
    add: (obj) => { addDict(obj); memo.clear(); fullScan(); }
  };

  if (document.body) start();
  else document.addEventListener('DOMContentLoaded', start, { once: true });
  window.addEventListener('load', start, { once: true });
})();
