import pygame
import sys
import os
import math

# =========================================================
# INICIALIZAÇÃO
# =========================================================

pygame.init()

# =========================================================
# CONFIGURAÇÃO DE DIRETÓRIOS
# =========================================================

BASE_DIR = os.path.dirname(os.path.abspath(__file__))

# Pasta do projeto: o script pode ser executado a partir de Downloads.
# Primeiro tenta o caminho conhecido do projeto; depois procura pastas próximas.
PROJETO_CONHECIDO = os.path.join(
    os.path.expanduser("~"),
    "OneDrive - Academico - Secretaria do Estado da Educação de São Paulo",
    "3ºA - Projeto Multidisciplinar em DS",
    "Projeto-Golden-Path-Recuperacao",
    "projeto-golden-path-7498115bde2d19ca5881a665067371005314cc47",
)

candidatos_projeto = [
    PROJETO_CONHECIDO,
    BASE_DIR,
    os.path.dirname(BASE_DIR),
    os.path.dirname(os.path.dirname(BASE_DIR)),
]
PROJETO_DIR = next(
    (pasta for pasta in candidatos_projeto
     if os.path.isdir(os.path.join(pasta, "fundos"))
     or os.path.isdir(os.path.join(pasta, "avatares"))),
    PROJETO_CONHECIDO if os.path.isdir(PROJETO_CONHECIDO) else os.path.dirname(BASE_DIR),
)

# Aceita nomes de pasta comuns e mantém o caminho relativo ao projeto.
AVATARES_DIR = next(
    (os.path.join(PROJETO_DIR, nome)
     for nome in ("avatares", "avatars", "sprites", os.path.join("assets", "avatares"))
     if os.path.isdir(os.path.join(PROJETO_DIR, nome))),
    os.path.join(PROJETO_DIR, "avatares"),
)

def localizar_recurso(nome_arquivo, pastas_extras=()):
    """Procura um recurso nas pastas do projeto, mesmo se o script estiver em Downloads."""
    pastas = [
        BASE_DIR,
        PROJETO_DIR,
        os.path.join(PROJETO_DIR, "fundos"),
        os.path.join(PROJETO_DIR, "avatares"),
        os.path.join(PROJETO_DIR, "assets"),
        os.path.join(PROJETO_DIR, "assets", "fundos"),
        os.path.join(PROJETO_DIR, "assets", "avatares"),
        *pastas_extras,
    ]
    for pasta in pastas:
        caminho = os.path.join(pasta, nome_arquivo)
        if os.path.isfile(caminho):
            return caminho
    return None

# =========================================================
# TELA
# =========================================================

info = pygame.display.Info()

LARGURA = info.current_w
ALTURA = info.current_h

tela = pygame.display.set_mode((LARGURA, ALTURA), pygame.FULLSCREEN)
pygame.display.set_caption("Jogo com Escolha de Avatar")

relogio = pygame.time.Clock()

TAMANHO = 100

# =========================================================
# FUNÇÃO PARA CARREGAR AVATAR
# =========================================================

def carregar_avatar(prefixo, inverter_original=False):

    frames_walk_base = []

    # =====================================================
    # CARREGAR FRAMES DE CAMINHADA
    # =====================================================

    try:
        arquivos = sorted(os.listdir(AVATARES_DIR))
    except OSError:
        arquivos = []

    # Se a pasta esperada não existir, procura os sprites nas pastas de recursos.
    if not arquivos:
        for pasta in (os.path.join(PROJETO_DIR, "assets", "avatares"),
                      os.path.join(PROJETO_DIR, "sprites"), BASE_DIR):
            try:
                encontrados = sorted(os.listdir(pasta))
            except OSError:
                continue
            if any(nome.lower().startswith(prefixo.lower() + "frame")
                   and nome.lower().endswith(".png") for nome in encontrados):
                AVATARES_LOCAL = pasta
                arquivos = encontrados
                break
        else:
            AVATARES_LOCAL = AVATARES_DIR
    else:
        AVATARES_LOCAL = AVATARES_DIR

    for nome in arquivos:

        if (
            nome.lower().startswith(
                prefixo.lower() + "frame"
            )
            and nome.lower().endswith(".png")
        ):

            try:
                caminho = os.path.join(
                    AVATARES_LOCAL,
                    nome
                )

                img = pygame.image.load(
                    caminho
                ).convert_alpha()

                img = pygame.transform.scale(
                    img,
                    (TAMANHO, TAMANHO)
                )

                frames_walk_base.append(img)

            except:
                continue

    # =====================================================
    # CASO NÃO ENCONTRE OS FRAMES
    # =====================================================

    if not frames_walk_base:

        try:
            caminho = os.path.join(
                AVATARES_LOCAL,
                prefixo + "frame0.png"
            )

            img = pygame.image.load(
                caminho
            ).convert_alpha()

            img = pygame.transform.scale(
                img,
                (TAMANHO, TAMANHO)
            )

            frames_walk_base = [img]

        except:

            fallback = pygame.Surface(
                (TAMANHO, TAMANHO),
                pygame.SRCALPHA
            )

            fallback.fill(
                (255, 0, 0, 255)
            )

            frames_walk_base = [fallback]

    # =====================================================
    # CARREGAR UMA IMAGEM INDIVIDUAL
    # =====================================================

    def carregar_unico(nome_arquivo):

        try:
            caminho = os.path.join(
                AVATARES_LOCAL,
                nome_arquivo + ".png"
            )

            img = pygame.image.load(
                caminho
            ).convert_alpha()

            return pygame.transform.scale(
                img,
                (TAMANHO, TAMANHO)
            )

        except:
            return frames_walk_base[0]

    # =====================================================
    # IMAGENS BASE
    # =====================================================

    idle_base = carregar_unico(
        prefixo + "frame0"
    )

    pulo_base = carregar_unico(
        prefixo + "pulo"
    )

    caindo_base = carregar_unico(
        prefixo + "caindo"
    )

    caida_base = carregar_unico(
        prefixo + "caida"
    )

    preparar_base = carregar_unico(
        prefixo + "preparandopulo"
    )

    # =====================================================
    # AGACHADO
    #
    # Avatar 2:
    # avatar2agachado.png
    #
    # Outros:
    # avatar1abaixado.png
    # avatar3abaixado.png
    # avatar4abaixado.png
    # =====================================================

    if prefixo.lower() == "avatar2":

        abaixado_base = carregar_unico(
            prefixo + "agachado"
        )

    else:

        abaixado_base = carregar_unico(
            prefixo + "abaixado"
        )


    
    # =====================================================
    # AUMENTAR PULO E AGACHAMENTO DO AVATAR 2
    # =====================================================

    if prefixo.lower() == "avatar2":
        TAMANHO_ESPECIAL = 130

        # Aumenta somente o frame de pulo
        pulo_base = pygame.transform.scale(
            pulo_base,
            (TAMANHO_ESPECIAL, TAMANHO_ESPECIAL)
        )

        # Aumenta somente o frame de agachamento
        abaixado_base = pygame.transform.scale(
            abaixado_base,
            (TAMANHO_ESPECIAL, TAMANHO_ESPECIAL)
        )

    # =====================================================
    # DIREÇÃO DO AVATAR
    # =====================================================

    if inverter_original:

        frames_walk_dir = frames_walk_base

        frames_walk_esq = [
            pygame.transform.flip(
                frame,
                True,
                False
            )
            for frame in frames_walk_base
        ]

    else:

        frames_walk_esq = frames_walk_base

        frames_walk_dir = [
            pygame.transform.flip(
                frame,
                True,
                False
            )
            for frame in frames_walk_base
        ]

    # =====================================================
    # RETORNAR TODAS AS IMAGENS
    # =====================================================

    return {

        # -------------------------------------------------
        # WALK
        # -------------------------------------------------

        "walk_esq": frames_walk_esq,
        "walk_dir": frames_walk_dir,

        # -------------------------------------------------
        # IDLE
        # -------------------------------------------------

        "idle_esq": (
            pygame.transform.flip(
                idle_base,
                True,
                False
            )
            if inverter_original
            else idle_base
        ),

        "idle_dir": (
            idle_base
            if inverter_original
            else pygame.transform.flip(
                idle_base,
                True,
                False
            )
        ),

        # -------------------------------------------------
        # PULO
        # -------------------------------------------------

        "pulo_esq": (
            pygame.transform.flip(
                pulo_base,
                True,
                False
            )
            if inverter_original
            else pulo_base
        ),

        "pulo_dir": (
            pulo_base
            if inverter_original
            else pygame.transform.flip(
                pulo_base,
                True,
                False
            )
        ),

        # -------------------------------------------------
        # CAINDO
        # -------------------------------------------------

        "caindo_esq": (
            pygame.transform.flip(
                caindo_base,
                True,
                False
            )
            if inverter_original
            else caindo_base
        ),

        "caindo_dir": (
            caindo_base
            if inverter_original
            else pygame.transform.flip(
                caindo_base,
                True,
                False
            )
        ),

        # -------------------------------------------------
        # CAÍDA
        # -------------------------------------------------

        "caida_esq": (
            pygame.transform.flip(
                caida_base,
                True,
                False
            )
            if inverter_original
            else caida_base
        ),

        "caida_dir": (
            caida_base
            if inverter_original
            else pygame.transform.flip(
                caida_base,
                True,
                False
            )
        ),

        # -------------------------------------------------
        # PREPARANDO PULO
        # -------------------------------------------------

        "preparar_esq": (
            pygame.transform.flip(
                preparar_base,
                True,
                False
            )
            if inverter_original
            else preparar_base
        ),

        "preparar_dir": (
            preparar_base
            if inverter_original
            else pygame.transform.flip(
                preparar_base,
                True,
                False
            )
        ),

        # -------------------------------------------------
        # AGACHADO
        # -------------------------------------------------

        "abaixado_esq": (
            pygame.transform.flip(
                abaixado_base,
                True,
                False
            )
            if inverter_original
            else abaixado_base
        ),

        "abaixado_dir": (
            abaixado_base
            if inverter_original
            else pygame.transform.flip(
                abaixado_base,
                True,
                False
            )
        )
    }


# =========================================================
# CARREGAMENTO DOS AVATARES
# =========================================================

avatar1 = carregar_avatar(
    "avatar1",
    inverter_original=True
)

avatar2 = carregar_avatar(
    "avatar2",
    inverter_original=False
)

avatar3 = carregar_avatar(
    "avatar3",
    inverter_original=False
)

avatar4 = carregar_avatar(
    "avatar4",
    inverter_original=False
)

lista_avatares = [
    avatar1,
    avatar2,
    avatar3,
    avatar4
]

# =========================================================
# CARREGAR CENÁRIO
# =========================================================

def carregar_fundo(nome):
    caminho = localizar_recurso(nome)
    if caminho:
        try:
            imagem = pygame.image.load(caminho).convert()
            return pygame.transform.scale(imagem, (LARGURA, ALTURA))
        except pygame.error as erro:
            print(f"Não foi possível carregar o fundo '{caminho}': {erro}")

    print(f"AVISO: não encontrei o fundo '{nome}' nas pastas do projeto: {PROJETO_DIR}")
    superficie = pygame.Surface((LARGURA, ALTURA))
    superficie.fill((45, 32, 24))
    return superficie


fundo = carregar_fundo(
    "cenario1.png"
)


# =========================================================
# CONFIGURAÇÃO DO MENU DE AVATARES
# =========================================================

# ---------------------------------------------------------
# FUNDO DO MENU — menos desfoque
# ---------------------------------------------------------

caminho_fundo_menu = localizar_recurso("fundo_menu.png")
if caminho_fundo_menu is None:
    raise FileNotFoundError(
        "Não encontrei fundos/fundo_menu.png. "
        f"Confira se o arquivo existe em: {os.path.join(PROJETO_DIR, 'fundos', 'fundo_menu.png')}"
    )
fundo_menu = pygame.image.load(caminho_fundo_menu).convert()

fundo_menu = pygame.transform.scale(
    fundo_menu,
    (LARGURA, ALTURA)
)

# Desfoque bem leve, mantendo o cenário reconhecível.
fundo_pequeno = pygame.transform.smoothscale(
    fundo_menu,
    (
        max(1, LARGURA // 18),
        max(1, ALTURA // 18)
    )
)

fundo_menu_blur = pygame.transform.smoothscale(
    fundo_pequeno,
    (LARGURA, ALTURA)
)


# =========================================================
# FONTE COM ESTÉTICA PIXEL
# =========================================================

# Procura uma fonte pixel instalada no computador.
# Se não existir, usa Consolas sem antialias.
fontes_pixel = [
    "pressstart2p",
    "silkscreen",
    "04b03",
    "joystix",
    "visitor",
    "arcade",
    "munro",
    "pixel",
    "consolas"
]

nome_fonte_pixel = "consolas"

for nome_fonte in fontes_pixel:
    if pygame.font.match_font(nome_fonte):
        nome_fonte_pixel = nome_fonte
        break

tamanho_fonte_titulo = max(
    22,
    int(ALTURA * 0.030)
)

fonte_titulo = pygame.font.SysFont(
    nome_fonte_pixel,
    tamanho_fonte_titulo,
    bold=True
)

fonte_menu = pygame.font.SysFont(
    nome_fonte_pixel,
    max(14, int(ALTURA * 0.019)),
    bold=True
)

fonte_pequena = pygame.font.SysFont(
    nome_fonte_pixel,
    max(11, int(ALTURA * 0.015)),
    bold=True
)


# =========================================================
# CORES DA ESTÉTICA
# =========================================================

DOURADO = (218, 170, 55)
DOURADO_CLARO = (255, 220, 110)

MADEIRA_ESCURO = (67, 39, 22)
MADEIRA = (104, 62, 32)
MADEIRA_CLARO = (139, 87, 43)

FOLHA_ESCURA = (42, 82, 38)
FOLHA = (73, 118, 52)
FOLHA_CLARA = (117, 151, 62)

CREME = (247, 230, 178)


# =========================================================
# DESENHAR FOLHA PIXEL
# =========================================================

def desenhar_folha_pixel(superficie, x, y, tamanho, cor=FOLHA):

    tamanho = max(4, int(tamanho))

    # Haste
    pygame.draw.rect(
        superficie,
        FOLHA_ESCURA,
        (
            int(x + tamanho * 0.45),
            int(y + tamanho * 0.45),
            max(2, tamanho // 5),
            max(3, tamanho)
        )
    )

    # Corpo da folha
    pontos = [
        (int(x + tamanho * 0.50), int(y)),
        (int(x + tamanho), int(y + tamanho * 0.25)),
        (int(x + tamanho * 0.82), int(y + tamanho * 0.75)),
        (int(x + tamanho * 0.30), int(y + tamanho * 0.65)),
        (int(x), int(y + tamanho * 0.30))
    ]

    pygame.draw.polygon(
        superficie,
        cor,
        pontos
    )

    # Brilho pixelado
    pygame.draw.rect(
        superficie,
        FOLHA_CLARA,
        (
            int(x + tamanho * 0.30),
            int(y + tamanho * 0.25),
            max(2, tamanho // 5),
            max(2, tamanho // 5)
        )
    )


# =========================================================
# MOLDURA DE MADEIRA
# =========================================================

def desenhar_moldura_madeira(superficie, rect, dourada=False):

    pygame.draw.rect(
        superficie,
        MADEIRA_ESCURO,
        rect
    )

    margem = max(4, rect.height // 16)

    pygame.draw.rect(
        superficie,
        MADEIRA,
        rect.inflate(
            -margem * 2,
            -margem * 2
        )
    )

    # Linhas das tábuas
    for deslocamento in range(18, rect.height, 28):

        pygame.draw.line(
            superficie,
            MADEIRA_CLARO,
            (
                rect.left + 10,
                rect.top + deslocamento
            ),
            (
                rect.right - 10,
                rect.top + deslocamento
            ),
            2
        )

    if dourada:

        pygame.draw.rect(
            superficie,
            DOURADO,
            rect,
            width=5
        )

        pygame.draw.rect(
            superficie,
            DOURADO_CLARO,
            rect.inflate(-8, -8),
            width=2
        )

    else:

        pygame.draw.rect(
            superficie,
            (44, 29, 19),
            rect,
            width=4
        )


# =========================================================
# PAINEL DE MADEIRA
# =========================================================

def desenhar_painel_madeira(superficie, rect):

    desenhar_moldura_madeira(
        superficie,
        rect,
        dourada=False
    )

    canto = max(5, rect.height // 18)

    cantos = [
        (
            rect.left + 8,
            rect.top + 8
        ),
        (
            rect.right - 8 - canto,
            rect.top + 8
        ),
        (
            rect.left + 8,
            rect.bottom - 8 - canto
        ),
        (
            rect.right - 8 - canto,
            rect.bottom - 8 - canto
        )
    ]

    for px, py in cantos:

        pygame.draw.rect(
            superficie,
            DOURADO,
            (
                px,
                py,
                canto,
                canto
            )
        )


# =========================================================
# TEXTO PIXELADO
# =========================================================

def desenhar_texto_pixel(
    superficie,
    texto,
    fonte,
    centro,
    cor=CREME,
    sombra=True
):

    if sombra:

        sombra_img = fonte.render(
            texto,
            False,
            (28, 18, 10)
        )

        sombra_rect = sombra_img.get_rect(
            center=(
                centro[0] + 3,
                centro[1] + 3
            )
        )

        superficie.blit(
            sombra_img,
            sombra_rect
        )

    texto_img = fonte.render(
        texto,
        False,
        cor
    )

    texto_rect = texto_img.get_rect(
        center=centro
    )

    superficie.blit(
        texto_img,
        texto_rect
    )


# =========================================================
# FOLHAS CAINDO — REMOVIDAS
# =========================================================
# As folhas agora são apenas elementos decorativos presos às madeiras.
# Não existe mais animação de folhas caindo pela tela.

def atualizar_folhas_menu(tempo_atual):
    pass


def desenhar_folhas_menu(superficie):
    pass


def desenhar_vinhas_madeira(superficie, rect, densidade=1.0):
    """Vinhas pixeladas contornando madeira, com folhas fixas (sem queda)."""
    # Linhas em degraus acompanham as quatro bordas da madeira.
    verde_escuro = (24, 55, 20)
    verde = (49, 100, 34)
    verde_luz = (108, 154, 57)
    margem = max(5, int(min(rect.width, rect.height) * .025))
    x0, y0, x1, y1 = rect.left + margem, rect.top + margem, rect.right - margem, rect.bottom - margem
    passo = max(12, int(min(rect.width, rect.height) * .055))
    # segmentos de vinhas nos lados, evitando cobrir o centro dos cartões
    for side in ('left', 'right'):
        x = x0 if side == 'left' else x1
        for k in range(0, rect.height, passo):
            yy = y0 + k
            dx = 4 if (k // passo) % 2 else -3
            pygame.draw.rect(superficie, verde_escuro, (x + dx - 2, yy, 5, passo + 2))
            pygame.draw.rect(superficie, verde, (x + dx, yy + 2, 2, max(4, passo - 3)))
            if (k // passo) % 2 == 0:
                desenhar_folha_pixel(superficie, x + dx + (8 if side == 'left' else -13), yy + 3, max(7, passo//2), verde)
                pygame.draw.rect(superficie, verde_luz, (x + dx + (10 if side == 'left' else -11), yy + 5, 2, 4))
    for k in range(0, rect.width, passo):
        xx = x0 + k
        # topo e base, em pequenos trechos como uma trepadeira
        pygame.draw.rect(superficie, verde_escuro, (xx, y0 - 2, passo + 2, 5))
        pygame.draw.rect(superficie, verde, (xx + 2, y0, max(4, passo - 3), 2))
        pygame.draw.rect(superficie, verde_escuro, (xx, y1 - 2, passo + 2, 5))
        pygame.draw.rect(superficie, verde, (xx + 2, y1, max(4, passo - 3), 2))
        if (k // passo) % 2 == 1:
            desenhar_folha_pixel(superficie, xx + 3, y0 + 3, max(7, passo//2), verde)
            desenhar_folha_pixel(superficie, xx + 5, y1 - 9, max(7, passo//2), verde)


def desenhar_maca_dourada(superficie, centro, tamanho, hover=False, tempo=0):
    """Maçã dourada pixel-art com brilho pulsante e destaque ao passar o mouse."""
    cx, cy = centro
    pulsar = int(3 * (1 + math.sin(tempo / 180)))
    tamanho = int(tamanho * (1.22 if hover else 1.0)) + (pulsar if hover else 0)
    tamanho = max(20, tamanho)
    # Aura em blocos (sem suavização para preservar pixel-art)
    aura = tamanho + (28 if hover else 14) + pulsar
    for r, alpha in ((aura, 24), (aura-8, 28), (aura-16, 32)):
        glow = pygame.Surface((r*2, r*2), pygame.SRCALPHA)
        pygame.draw.rect(glow, (255, 220, 40, alpha), (r//2, r//2, r, r))
        superficie.blit(glow, (cx-r, cy-r), special_flags=pygame.BLEND_RGBA_ADD)
    # silhueta dourada em degraus
    px = max(3, tamanho // 7)
    pts = [(cx-2*px,cy-2*px),(cx-px,cy-3*px),(cx,cy-2*px),(cx+px,cy-3*px),(cx+2*px,cy-2*px),(cx+3*px,cy-px),(cx+3*px,cy+px),(cx+2*px,cy+2*px),(cx+px,cy+3*px),(cx-2*px,cy+3*px),(cx-3*px,cy+2*px),(cx-4*px,cy),(cx-3*px,cy-px)]
    pygame.draw.polygon(superficie, (113, 65, 8), [(x+3,y+4) for x,y in pts])
    pygame.draw.polygon(superficie, (255, 176, 13), pts)
    pygame.draw.rect(superficie, (255, 218, 39), (cx-2*px, cy-2*px, 4*px, 4*px))
    pygame.draw.rect(superficie, (255, 244, 133), (cx-2*px, cy-px, px, 2*px))
    pygame.draw.rect(superficie, (255, 248, 176), (cx-px, cy-2*px, px, px))
    pygame.draw.rect(superficie, (111, 161, 36), (cx, cy-4*px, px, px))
    pygame.draw.rect(superficie, (54, 111, 27), (cx+px, cy-4*px, 2*px, px))
    pygame.draw.rect(superficie, (110, 61, 15), (cx, cy-3*px, px, px))
    return pygame.Rect(cx-tamanho//2, cy-tamanho//2, tamanho, tamanho)


# =========================================================
# POSIÇÃO DOS QUATRO AVATARES
# =========================================================

tamanho_botao = int(
    ALTURA * 0.155
)

espaco_botoes = int(
    ALTURA * 0.022
)

inicio_x = int(
    LARGURA * 0.56
)

inicio_y = int(
    ALTURA * 0.30
)

posicoes_botoes = [
    (
        inicio_x,
        inicio_y
    ),
    (
        inicio_x + tamanho_botao + espaco_botoes,
        inicio_y
    ),
    (
        inicio_x,
        inicio_y + tamanho_botao + espaco_botoes
    ),
    (
        inicio_x + tamanho_botao + espaco_botoes,
        inicio_y + tamanho_botao + espaco_botoes
    )
]

botoes = []

for x, y in posicoes_botoes:

    botoes.append(
        pygame.Rect(
            x,
            y,
            tamanho_botao,
            tamanho_botao
        )
    )


# =========================================================
# AVATAR PRINCIPAL
# =========================================================

# Menor e mais próximo do canto inferior esquerdo.
tamanho_avatar_grande = int(
    ALTURA * 0.43
)

avatar_escolhido = lista_avatares[3]

escolhendo_avatar = True


# =========================================================
# CONTROLES DA ANIMAÇÃO
# =========================================================

tempo_inicio_oi = pygame.time.get_ticks()
duracao_oi = 1800

tempo_ultimo_piscar = pygame.time.get_ticks()
intervalo_piscar = 3500
duracao_piscada = 180

esta_piscando = False
inicio_piscada = 0


# =========================================================
# MENSAGEM DE BLOQUEIO
# =========================================================

mensagem_bloqueado = ""

tempo_mensagem_bloqueado = 0

duracao_mensagem_bloqueado = 1800


# =========================================================
# FUNÇÕES DOS AVATARES
# =========================================================

def pegar_imagem_avatar(
    avatar,
    piscando=False
):

    if (
        piscando
        and "blink_dir" in avatar
    ):

        return avatar["blink_dir"]

    return avatar["idle_dir"]


def pegar_frame_oi(
    avatar,
    tempo
):

    if "wave_dir" in avatar:

        frames_oi = avatar["wave_dir"]

        if len(frames_oi) > 0:

            velocidade = 160

            indice = int(
                tempo / velocidade
            ) % len(frames_oi)

            return frames_oi[indice]

    return avatar["idle_dir"]



# =========================================================
# CONFIGURAÇÕES FINAIS DO MENU
# =========================================================

avatar_escolhido = lista_avatares[3]
modo_menu = True


# =========================================================
# MENU — ESTILO PIXEL ART DA REFERÊNCIA
# =========================================================

# A referência usa uma composição bem definida:
#   • cenário desfocado ocupando toda a tela;
#   • personagem grande no canto inferior esquerdo;
#   • placa de título centralizada no alto;
#   • grande painel de madeira no lado direito;
#   • quatro placas penduradas dentro do painel;
#   • botão CONTINUAR no canto inferior direito.
# Todas as medidas abaixo são proporcionais à tela para manter a aparência
# mesmo quando o jogo for executado em outra resolução.

DOURADO = (214, 164, 70)
DOURADO_CLARO = (255, 219, 128)
DOURADO_SOMBRA = (125, 76, 30)

MADEIRA_QUASE_PRETA = (38, 20, 11)
MADEIRA_ESCURO = (67, 34, 16)
MADEIRA = (112, 61, 28)
MADEIRA_CLARA = (151, 86, 39)
MADEIRA_LUZ = (183, 109, 52)

FOLHA_ESCURA = (25, 54, 20)
FOLHA = (58, 108, 40)
FOLHA_CLARA = (111, 155, 61)
CREME = (250, 232, 177)
PRETO_PIXEL = (31, 17, 8)


def desenhar_retangulo_pixel(superficie, rect, cor, borda=None, largura=0, sombra=True):
    if sombra:
        pygame.draw.rect(superficie, (15, 8, 5), rect.move(7, 9))
        pygame.draw.rect(superficie, (34, 17, 8), rect.move(3, 4))
    pygame.draw.rect(superficie, cor, rect)
    if borda:
        pygame.draw.rect(superficie, borda, rect, width=max(1, largura))


# ---------------------------------------------------------
# PALETA — floresta antiga, madeira entalhada e ouro
# ---------------------------------------------------------
OURO = (224, 174, 72)
OURO_LUZ = (255, 225, 145)
OURO_SOMBRA = (112, 67, 25)
MADEIRA_0 = (27, 13, 7)
MADEIRA_1 = (48, 23, 10)
MADEIRA_2 = (83, 39, 16)
MADEIRA_3 = (119, 59, 24)
MADEIRA_4 = (153, 82, 35)
MADEIRA_5 = (185, 112, 55)
VERDE_0 = (20, 48, 22)
VERDE_1 = (37, 83, 34)
VERDE_2 = (65, 123, 48)
VERDE_3 = (111, 161, 67)
CREME = (250, 235, 194)
PRETO_PIXEL = (25, 14, 8)


def desenhar_texto_pixel(superficie, texto, fonte, centro, cor=CREME, sombra=True):
    if sombra:
        sombra_img = fonte.render(texto, False, PRETO_PIXEL)
        superficie.blit(sombra_img, sombra_img.get_rect(center=(centro[0] + 3, centro[1] + 4)))
    img = fonte.render(texto, False, cor)
    superficie.blit(img, img.get_rect(center=centro))


def desenhar_folha_pixel(superficie, x, y, tamanho, cor=VERDE_2, direcao=1):
    """Folha pixel-art com nervura, recortes e três níveis de verde."""
    t = max(9, int(tamanho))
    w, h = int(t * 1.35), t
    if direcao < 0:
        w = -w
    x0 = int(x)
    y0 = int(y)
    # Silhueta em degraus
    if w >= 0:
        pontos = [(x0, y0+h//2), (x0+t//4, y0+h//4), (x0+w//2, y0),
                  (x0+w, y0+h//3), (x0+w-t//5, y0+h//2),
                  (x0+w//2, y0+h), (x0+t//3, y0+3*h//4)]
    else:
        pontos = [(x0, y0+h//2), (x0-t//4, y0+h//4), (x0+w//2, y0),
                  (x0+w, y0+h//3), (x0+w+t//5, y0+h//2),
                  (x0+w//2, y0+h), (x0-t//3, y0+3*h//4)]
    pygame.draw.polygon(superficie, VERDE_0, [(px+2, py+3) for px, py in pontos])
    pygame.draw.polygon(superficie, VERDE_1, pontos)
    brilho = [(pontos[0][0], pontos[0][1]), (pontos[1][0], pontos[1][1]),
              (pontos[2][0], pontos[2][1]), (pontos[3][0], pontos[3][1]-1),
              (pontos[4][0], pontos[4][1]+1)]
    pygame.draw.polygon(superficie, cor, brilho)
    pygame.draw.line(superficie, VERDE_3, pontos[0], pontos[3], max(1, t//9))
    pygame.draw.rect(superficie, VERDE_3,
                     (min(pontos[1][0], pontos[2][0]), y0+h//4, max(2, t//5), max(2, t//7)))


def desenhar_vinhas_madeira(superficie, rect, densidade=1.0):
    """Trepadeiras curvas em degraus, com folhas em camadas e brilho."""
    sombra=(12,35,15); verde0=(25,65,25); verde1=(48,105,34)
    verde2=(82,145,43); verde3=(145,190,66); brilho=(205,229,105)
    m=max(8,int(min(rect.width,rect.height)*.035))
    # trepadeiras serpenteiam pelas laterais em segmentos pixelados
    for lado in (-1,1):
        xbase=rect.left+m if lado<0 else rect.right-m
        pontos=[]
        for i,yy in enumerate(range(rect.top+m,rect.bottom-m, max(12,int(rect.height*.075)))):
            xx=xbase + lado*((-1)**i)*max(3,int(rect.width*.012))
            pontos.append((xx,yy))
        if len(pontos)>1:
            pygame.draw.lines(superficie,sombra,False,[(x+3,y+3) for x,y in pontos],8)
            pygame.draw.lines(superficie,verde0,False,pontos,6)
            pygame.draw.lines(superficie,verde2,False,[(x-1,y) for x,y in pontos],2)
        for i,(xx,yy) in enumerate(pontos):
            if i%2==0:
                direcao=1 if lado<0 else -1
                fx=xx+(8 if direcao>0 else -int(rect.width*.09))
                t=max(12,int(min(rect.width,rect.height)*.075))
                desenhar_folha_pixel(superficie,fx,yy-5,t,verde2,direcao)
                # nervura iluminada e broto
                pygame.draw.rect(superficie,verde3,(fx+3,yy-1, max(3,t//4),2))
                pygame.draw.rect(superficie,brilho,(fx+5,yy-3, max(2,t//7),2))
    # cipós atravessando discretamente os cantos superior e inferior
    for lado in (-1,1):
        x=rect.left+m if lado<0 else rect.right-m
        for y in (rect.top+m,rect.bottom-m-8):
            pygame.draw.rect(superficie,sombra,(x-3,y+3, max(18,int(rect.width*.10)),5))
            pygame.draw.rect(superficie,verde1,(x,y, max(16,int(rect.width*.09)),3))
            desenhar_folha_pixel(superficie,x+(8 if lado<0 else -int(rect.width*.08)),
                                 y-7,max(13,int(rect.height*.07)),verde3,1 if lado<0 else -1)


def _desenhar_tabuas(superficie, rect, semente=0, quantidade=6):
    """Adiciona tábuas e veios pixelados à área de madeira informada."""
    if rect.width < 4 or rect.height < 4:
        return
    # Faixas horizontais alternadas para sugerir tábuas sobrepostas.
    altura = max(5, rect.height // max(2, int(quantidade)))
    paleta = (MADEIRA_2, MADEIRA_3, MADEIRA_4, MADEIRA_3, MADEIRA_2)
    y = rect.top
    indice = 0
    while y < rect.bottom:
        h = min(altura, rect.bottom - y)
        cor = paleta[(indice + int(semente)) % len(paleta)]
        pygame.draw.rect(superficie, cor, (rect.left + 2, y, max(1, rect.width - 4), h))
        # Bordas de sombra/luz entre as tábuas.
        if y > rect.top:
            pygame.draw.line(superficie, MADEIRA_1, (rect.left + 3, y), (rect.right - 3, y), 2)
            pygame.draw.line(superficie, MADEIRA_5, (rect.left + 5, y + 2), (rect.right - 5, y + 2), 1)
        # Veios quebrados em pequenos segmentos, mantendo estética pixel-art.
        margem = max(5, rect.width // 18)
        largura_util = max(1, rect.width - 2 * margem)
        x1 = rect.left + margem + ((indice * 37 + int(semente) * 11) % largura_util)
        comp = max(8, min(rect.width // 4, 38 + ((indice * 13 + int(semente)) % 47)))
        x2 = min(rect.right - margem, x1 + comp)
        yy = y + max(2, h // 3)
        if x2 > x1:
            pygame.draw.line(superficie, MADEIRA_1, (x1, yy + 2), (x2, yy + 2), 2)
            pygame.draw.line(superficie, MADEIRA_5, (x1 + 2, yy), (max(x1 + 2, x2 - 5), yy), 1)
        # Pequeno nó de madeira ocasional.
        if indice % 3 == 1 and rect.width > 45 and h > 7:
            nx = rect.left + margem + ((indice * 53 + int(semente) * 7) % largura_util)
            ny = y + h // 2
            pygame.draw.rect(superficie, MADEIRA_1, (nx, ny, 7, 4))
            pygame.draw.rect(superficie, MADEIRA_5, (nx + 2, ny + 1, 3, 1))
        y += h
        indice += 1


def desenhar_painel_madeira_referencia(superficie):
    """Fundo com aparência de tronco antigo, profundidade e textura pixelada."""
    painel = painel_menu_rect
    # sombra projetada e silhueta de tronco
    pygame.draw.rect(superficie, (10, 6, 3), painel.move(11, 14))
    pygame.draw.rect(superficie, MADEIRA_0, painel.move(5, 7))
    pygame.draw.rect(superficie, MADEIRA_1, painel)
    borda = painel.inflate(-8, -8)
    pygame.draw.rect(superficie, MADEIRA_4, borda, 4)
    pygame.draw.rect(superficie, OURO_SOMBRA, painel.inflate(-17,-17), 3)
    interior = painel.inflate(-25, -25)
    pygame.draw.rect(superficie, MADEIRA_2, interior)
    # faixas verticais do tronco e luz lateral
    cx = interior.centerx
    pygame.draw.rect(superficie, MADEIRA_1, (cx-int(interior.width*.13), interior.top,
                                             int(interior.width*.26), interior.height))
    pygame.draw.rect(superficie, MADEIRA_3, (cx-int(interior.width*.105), interior.top,
                                             int(interior.width*.21), interior.height))
    pygame.draw.rect(superficie, MADEIRA_4, (cx-int(interior.width*.085), interior.top,
                                             max(3,int(interior.width*.018)), interior.height))
    pygame.draw.rect(superficie, MADEIRA_1, (interior.left+5, interior.top+5, 4, interior.height-10))
    pygame.draw.rect(superficie, MADEIRA_5, (interior.right-10, interior.top+6, 3, interior.height-12))
    _desenhar_tabuas(superficie, interior, 17, 12)
    # raízes pixeladas na base, atrás das placas
    base = interior.bottom-12
    for lado in (-1,1):
        x0 = cx + lado*int(interior.width*.08)
        x1 = cx + lado*int(interior.width*.34)
        pygame.draw.lines(superficie, MADEIRA_1, False,
                          [(x0,base-20),(x0+lado*18,base-8),(x1,base),(x1+lado*18,base)], 9)
        pygame.draw.lines(superficie, MADEIRA_4, False,
                          [(x0,base-24),(x0+lado*18,base-12),(x1,base-4)], 3)
    # placas/cantoneiras nos quatro cantos
    c=max(10,int(min(painel.size)*.028))
    for xx,yy,sx,sy in ((painel.left+9,painel.top+9,1,1),
                        (painel.right-9,painel.top+9,-1,1),
                        (painel.left+9,painel.bottom-9,1,-1),
                        (painel.right-9,painel.bottom-9,-1,-1)):
        pygame.draw.rect(superficie, OURO_SOMBRA,(xx-2,yy-2,c,c))
        pygame.draw.rect(superficie, OURO,(xx,yy,c-3,4))
        pygame.draw.rect(superficie, OURO,(xx,yy,4,c-3))
        pygame.draw.rect(superficie, OURO_LUZ,(xx+3,yy+3,3,3))
    return painel, interior


def desenhar_placa_titulo(superficie, rect, texto):
    """Placa superior inspirada na referência: tábuas sobrepostas e brilho."""
    pygame.draw.rect(superficie, (10,5,2), rect.move(7,9))
    pygame.draw.rect(superficie, MADEIRA_0, rect)
    pygame.draw.rect(superficie, MADEIRA_4, rect.inflate(-5,-5), 4)
    pygame.draw.rect(superficie, OURO_SOMBRA, rect.inflate(-12,-12), 3)
    miolo=rect.inflate(-18,-18)
    pygame.draw.rect(superficie, MADEIRA_3, miolo)
    _desenhar_tabuas(superficie, miolo, 41, 5)
    pygame.draw.line(superficie, MADEIRA_5,(miolo.left+8,miolo.top+5),(miolo.right-8,miolo.top+5),3)
    pygame.draw.line(superficie, MADEIRA_1,(miolo.left+8,miolo.bottom-5),(miolo.right-8,miolo.bottom-5),3)
    # rebites metálicos
    for x in (rect.left+12,rect.right-18):
        for y in (rect.top+12,rect.bottom-18):
            pygame.draw.rect(superficie, OURO_SOMBRA,(x,y,7,7))
            pygame.draw.rect(superficie, OURO_LUZ,(x+1,y+1,3,2))
    desenhar_texto_pixel(superficie,texto,fonte_titulo,rect.center,OURO_LUZ)


def desenhar_corda_placa(superficie, rect, hover=False):
    cx, topo = rect.centerx, rect.top
    y_ancora = topo - max(15, int(rect.height * .18))
    abertura = int(rect.width * .27)
    for x in (rect.left + abertura, rect.right - abertura):
        pygame.draw.line(superficie, (28, 15, 8), (cx, y_ancora), (x, topo+2), 7)
        pygame.draw.line(superficie, (173, 119, 57), (cx-1, y_ancora), (x, topo+1), 3)
    pygame.draw.rect(superficie, MADEIRA_0, (cx-7, y_ancora-5, 14, 13))
    pygame.draw.rect(superficie, OURO_LUZ if hover else OURO, (cx-3, y_ancora-4, 6, 9))


def desenhar_placa_avatar_referencia(superficie, rect, bloqueada=False, hover=False, avatar=None):
    """Placa de madeira pendurada, com tábuas, relevo, luz e vinhas nos cantos."""
    desenhar_corda_placa(superficie,rect,hover)
    pygame.draw.rect(superficie,(9,5,3),rect.move(7,9))
    pygame.draw.rect(superficie,MADEIRA_0,rect)
    pygame.draw.rect(superficie,MADEIRA_4,rect.inflate(-5,-5),4)
    pygame.draw.rect(superficie,OURO_SOMBRA,rect.inflate(-11,-11),2)
    inner=rect.inflate(-17,-17)
    pygame.draw.rect(superficie,MADEIRA_2,inner)
    # três tábuas horizontais com chanfro e veio
    h=max(5,inner.height//3)
    for i in range(3):
        board=pygame.Rect(inner.left+3,inner.top+i*h,inner.width-6,h+2)
        pygame.draw.rect(superficie,MADEIRA_1,board.move(0,3))
        pygame.draw.rect(superficie,MADEIRA_3,board)
        pygame.draw.line(superficie,MADEIRA_5,(board.left+5,board.top+3),(board.right-7,board.top+3),2)
        pygame.draw.line(superficie,MADEIRA_1,(board.left+5,board.bottom-3),(board.right-7,board.bottom-3),2)
        _desenhar_tabuas(superficie,board,100+i,2)
    # moldura interna e rebites de bronze
    pygame.draw.rect(superficie,OURO_SOMBRA,inner,2)
    for px,py in ((rect.left+9,rect.top+9),(rect.right-15,rect.top+9),
                  (rect.left+9,rect.bottom-15),(rect.right-15,rect.bottom-15)):
        pygame.draw.rect(superficie,MADEIRA_1,(px+1,py+2,7,7))
        pygame.draw.rect(superficie,OURO,(px,py,6,6))
        pygame.draw.rect(superficie,OURO_LUZ,(px+1,py+1,2,2))
    # pequenas vinhas decorativas nos cantos, sem cobrir a área do personagem
    t=max(10,int(rect.width*.13))
    desenhar_folha_pixel(superficie,rect.left+5,rect.top+8,t,VERDE_3,1)
    desenhar_folha_pixel(superficie,rect.right-t-5,rect.bottom-t-7,t,VERDE_2,-1)
    if bloqueada:
        cx,cy=rect.center; r=max(14,int(rect.width*.105))
        pygame.draw.rect(superficie,MADEIRA_1,(cx-r,cy-r,r*2,r*2))
        pygame.draw.rect(superficie,OURO_SOMBRA,(cx-r,cy-r,r*2,r*2),3)
        pygame.draw.rect(superficie,OURO,(cx-r//2,cy-r//5,r,r))
        pygame.draw.rect(superficie,OURO_LUZ,(cx-r//3,cy-r//2,max(4,r//2),r//2),3)
        desenhar_texto_pixel(superficie,"DESBLOQUEIE",fonte_pequena,(cx,rect.bottom-int(rect.height*.24)),CREME)
        desenhar_texto_pixel(superficie,"EM BREVE",fonte_pequena,(cx,rect.bottom-int(rect.height*.13)),OURO_LUZ)
    elif avatar is not None:
        img=avatar["idle_dir"]
        limite=int(min(rect.width,rect.height)*.65)
        escala=min(limite/img.get_width(),limite/img.get_height())
        img=pygame.transform.scale(img,(max(1,int(img.get_width()*escala)),max(1,int(img.get_height()*escala))))
        superficie.blit(img,img.get_rect(center=(rect.centerx,rect.centery+2)))
        pygame.draw.rect(superficie,OURO_LUZ,rect.inflate(-5,-5),2)
    if hover:
        pygame.draw.rect(superficie,OURO_LUZ,rect.inflate(8,8),3)
        pygame.draw.rect(superficie,OURO,rect.inflate(14,14),2)


def desenhar_botao_jogo_referencia(superficie, rect, texto, hover=False, seta=False):
    """Botões CONTINUAR/VOLTAR com a mesma madeira trabalhada das placas."""
    pygame.draw.rect(superficie,(9,5,3),rect.move(7,9))
    pygame.draw.rect(superficie,MADEIRA_0,rect)
    pygame.draw.rect(superficie,MADEIRA_4,rect.inflate(-5,-5),4)
    inner=rect.inflate(-12,-12)
    pygame.draw.rect(superficie,MADEIRA_3,inner)
    _desenhar_tabuas(superficie,inner,73,4)
    pygame.draw.line(superficie,OURO_LUZ,(rect.left+12,rect.top+7),(rect.right-12,rect.top+7),2)
    pygame.draw.line(superficie,MADEIRA_1,(rect.left+12,rect.bottom-7),(rect.right-12,rect.bottom-7),3)
    centro_x=rect.left+int(rect.width*.43) if seta else rect.centerx
    desenhar_texto_pixel(superficie,texto,fonte_menu,(centro_x,rect.centery),OURO_LUZ)
    if seta:
        cx,cy=rect.right-int(rect.width*.14),rect.centery
        pts=[(cx-13,cy-7),(cx+1,cy-7),(cx+1,cy-14),(cx+18,cy),(cx+1,cy+14),(cx+1,cy+7),(cx-13,cy+7)]
        pygame.draw.polygon(superficie,MADEIRA_0,[(x+2,y+3) for x,y in pts])
        pygame.draw.polygon(superficie,VERDE_2,pts)
        pygame.draw.rect(superficie,VERDE_3,(cx-8,cy-4,9,3))
    if hover:
        pygame.draw.rect(superficie,OURO_LUZ,rect.inflate(8,8),3)


# ---------------------------------------------------------
# MAÇÃ DOURADA — usa o sprite enviado, mantendo pixel nítido
# ---------------------------------------------------------
caminho_maca = localizar_recurso("Maça.png") or localizar_recurso("Maca.png")
if caminho_maca is None:
    caminho_maca = localizar_recurso("Maçã.png")
try:
    SPRITE_MACA = pygame.image.load(caminho_maca).convert_alpha() if caminho_maca else None
except (pygame.error, OSError):
    SPRITE_MACA = None


def desenhar_maca_dourada(superficie, centro, tamanho, hover=False, tempo=0):
    pulso = int(2 * (1 + math.sin(tempo / 220))) if hover else 0
    tamanho_final = max(24, int(tamanho * (1.08 if hover else 1.0)) + pulso)
    if SPRITE_MACA is not None:
        proporcao = SPRITE_MACA.get_width() / SPRITE_MACA.get_height()
        h = tamanho_final
        w = max(1, int(h * proporcao))
        sprite = pygame.transform.scale(SPRITE_MACA, (w, h))
        if hover:
            aura = pygame.Surface((w+34,h+34), pygame.SRCALPHA)
            pygame.draw.rect(aura, (255,207,55,34), (7,7,w+20,h+20))
            superficie.blit(aura, aura.get_rect(center=centro))
        superficie.blit(sprite, sprite.get_rect(center=centro))
        return sprite.get_rect(center=centro)
    # Fallback caso o arquivo de sprite não esteja disponível
    cx, cy = centro
    px = max(3, tamanho_final//8)
    pts = [(cx-2*px,cy-2*px),(cx-px,cy-3*px),(cx,cy-2*px),
           (cx+px,cy-3*px),(cx+2*px,cy-2*px),(cx+3*px,cy-px),
           (cx+3*px,cy+px),(cx+2*px,cy+2*px),(cx+px,cy+3*px),
           (cx-2*px,cy+3*px),(cx-3*px,cy+2*px),(cx-4*px,cy),
           (cx-3*px,cy-px)]
    pygame.draw.polygon(superficie, (92,49,8), [(x+3,y+4) for x,y in pts])
    pygame.draw.polygon(superficie, (255,185,20), pts)
    pygame.draw.rect(superficie, (255,245,139), (cx-2*px,cy-px,px,2*px))
    return pygame.Rect(cx-tamanho_final//2,cy-tamanho_final//2,tamanho_final,tamanho_final)


def atualizar_folhas_menu(tempo_atual):
    pass


def desenhar_folhas_menu(superficie):
    pass


# ---------------------------------------------------------
# LAYOUT RESPONSIVO DO MENU
# ---------------------------------------------------------
painel_menu_rect = pygame.Rect(
    int(LARGURA*.505), int(ALTURA*.235),
    int(LARGURA*.445), int(ALTURA*.535)
)
margem_x = max(18, int(painel_menu_rect.width*.075))
margem_y = max(18, int(painel_menu_rect.height*.105))
gap_placas = max(14, int(min(painel_menu_rect.size)*.055))
slot_side = min(
    int((painel_menu_rect.width-2*margem_x-gap_placas)/2),
    int((painel_menu_rect.height-2*margem_y-gap_placas)/2)
)
conjunto_w = slot_side*2+gap_placas
conjunto_h = slot_side*2+gap_placas
inicio_placas_x = painel_menu_rect.centerx-conjunto_w//2
inicio_placas_y = painel_menu_rect.centery-conjunto_h//2
posicoes_placas = [
    (inicio_placas_x,inicio_placas_y),
    (inicio_placas_x+slot_side+gap_placas,inicio_placas_y),
    (inicio_placas_x,inicio_placas_y+slot_side+gap_placas),
    (inicio_placas_x+slot_side+gap_placas,inicio_placas_y+slot_side+gap_placas)
]
botoes = [pygame.Rect(x,y,slot_side,slot_side) for x,y in posicoes_placas]

tamanho_avatar_grande = int(ALTURA*.39)
avatar_escolhido = lista_avatares[3]
titulo_texto = "ESCOLHA SEU AVATAR!"
titulo_texto_w, titulo_texto_h = fonte_titulo.size(titulo_texto)
placa_titulo_w = min(int(LARGURA*.48), titulo_texto_w+int(LARGURA*.065))
placa_titulo_h = max(int(ALTURA*.085), titulo_texto_h+int(ALTURA*.035))
placa_titulo = pygame.Rect((LARGURA-placa_titulo_w)//2,
                           int(ALTURA*.055), placa_titulo_w, placa_titulo_h)

continuar_texto_w, continuar_texto_h = fonte_menu.size("CONTINUAR")
botao_continuar_w = max(int(LARGURA*.225), continuar_texto_w+int(LARGURA*.055))
botao_continuar_h = max(int(ALTURA*.085), continuar_texto_h+int(ALTURA*.035))
botao_continuar_menu = pygame.Rect(
    int(LARGURA*.695), int(ALTURA*.835), botao_continuar_w, botao_continuar_h
)

tempo_inicio_oi = pygame.time.get_ticks()
duracao_oi = 1800
tempo_ultimo_piscar = pygame.time.get_ticks()
intervalo_piscar = 3500
duracao_piscada = 180
esta_piscando = False
inicio_piscada = 0
mensagem_bloqueado = False
tempo_mensagem_bloqueado = 0
duracao_mensagem_bloqueado = 1800


def pegar_imagem_avatar(avatar, piscando=False):
    if piscando and "blink_dir" in avatar:
        return avatar["blink_dir"]
    return avatar["idle_dir"]


def pegar_frame_oi(avatar, tempo):
    if "wave_dir" in avatar and len(avatar["wave_dir"]) > 0:
        frames_oi = avatar["wave_dir"]
        return frames_oi[int(tempo/160) % len(frames_oi)]
    return avatar["idle_dir"]


# =========================================================
# ESTADO DO GAMEPLAY
# =========================================================

def iniciar_gameplay():

    TAMANHO = 100

    chao = int(
        ALTURA * (500 / 600)
        - TAMANHO
    )

    x = LARGURA // 2
    y = chao

    vel_x = 5
    vel_y = 0

    gravidade = 0.5
    forca_pulo = -12

    no_chao = True
    olhando_direita = True

    tempo_animacao = 0
    vel_animacao = 0.2

    tempo_pouso = 0

    return {
        "TAMANHO": TAMANHO,
        "chao": chao,
        "x": x,
        "y": y,
        "vel_x": vel_x,
        "vel_y": vel_y,
        "gravidade": gravidade,
        "forca_pulo": forca_pulo,
        "no_chao": no_chao,
        "olhando_direita": olhando_direita,
        "tempo_animacao": tempo_animacao,
        "vel_animacao": vel_animacao,
        "tempo_pouso": tempo_pouso
    }



# =========================================================
# LOOP GERAL
# =========================================================

while True:

    # =====================================================
    # MENU DE ESCOLHA
    # =====================================================

    escolhendo_avatar = True

    while escolhendo_avatar:

        tempo_atual = pygame.time.get_ticks()
        mouse_pos = pygame.mouse.get_pos()

        # FUNDO com contraste controlado para destacar a interface
        tela.blit(fundo_menu_blur, (0, 0))
        camada_escura = pygame.Surface((LARGURA, ALTURA), pygame.SRCALPHA)
        camada_escura.fill((8, 12, 7, 52))
        tela.blit(camada_escura, (0, 0))

        # Moldura do título
        desenhar_placa_titulo(tela, placa_titulo, titulo_texto)

        # Painel principal e folhagens
        desenhar_painel_madeira_referencia(tela)
        desenhar_vinhas_madeira(tela, painel_menu_rect)

        # Avatar em destaque à esquerda
        avatar_principal = pygame.transform.scale(
            avatar_escolhido["idle_dir"],
            (tamanho_avatar_grande, tamanho_avatar_grande)
        )
        avatar_principal_rect = avatar_principal.get_rect(
            midbottom=(int(LARGURA*.205), int(ALTURA*.855))
        )
        if not mensagem_bloqueado:
            # sombra suave no chão para ancorar o personagem
            sombra_avatar = pygame.Surface((int(tamanho_avatar_grande*.72), 24), pygame.SRCALPHA)
            pygame.draw.ellipse(sombra_avatar, (8, 5, 3, 105), sombra_avatar.get_rect())
            tela.blit(sombra_avatar, sombra_avatar.get_rect(
                midbottom=(avatar_principal_rect.centerx, avatar_principal_rect.bottom+3)))
            tela.blit(avatar_principal, avatar_principal_rect)

        # Quatro placas simétricas
        for i, botao in enumerate(botoes):
            hover = botao.collidepoint(mouse_pos)
            rect = botao.inflate(8, 8) if hover else botao
            rect.center = botao.center
            desenhar_placa_avatar_referencia(
                tela, rect, bloqueada=(i != 3), hover=hover,
                avatar=lista_avatares[3] if i == 3 else None
            )

        if mensagem_bloqueado:
            placa_bloqueio = pygame.Rect(
                int(LARGURA*.105), int(ALTURA*.40),
                int(LARGURA*.27), int(ALTURA*.14)
            )
            desenhar_botao_jogo_referencia(tela, placa_bloqueio, "EM BREVE")

        hover_continuar = botao_continuar_menu.collidepoint(mouse_pos)
        desenhar_botao_jogo_referencia(
            tela, botao_continuar_menu, "CONTINUAR",
            hover=hover_continuar, seta=True
        )

        # -------------------------------------------------
        # EVENTOS DO MENU
        # -------------------------------------------------
        for evento in pygame.event.get():
            if evento.type == pygame.QUIT:
                pygame.quit()
                sys.exit()

            if evento.type == pygame.KEYDOWN and evento.key == pygame.K_ESCAPE:
                pygame.quit()
                sys.exit()

            if evento.type == pygame.MOUSEBUTTONDOWN and evento.button == 1:
                for i, botao in enumerate(botoes):
                    if botao.collidepoint(evento.pos):
                        if i == 3:
                            avatar_escolhido = lista_avatares[3]
                            mensagem_bloqueado = False
                        else:
                            mensagem_bloqueado = True
                            tempo_mensagem_bloqueado = pygame.time.get_ticks()

                if botao_continuar_menu.collidepoint(evento.pos):
                    if avatar_escolhido == lista_avatares[3]:
                        escolhendo_avatar = False

        pygame.display.flip()
        relogio.tick(60)


    # =====================================================
    # INICIAR GAMEPLAY
    # =====================================================

    estado_jogo = iniciar_gameplay()

    TAMANHO = estado_jogo["TAMANHO"]

    chao = estado_jogo["chao"]

    x = estado_jogo["x"]
    y = estado_jogo["y"]

    vel_x = estado_jogo["vel_x"]
    vel_y = estado_jogo["vel_y"]

    gravidade = estado_jogo["gravidade"]
    forca_pulo = estado_jogo["forca_pulo"]

    no_chao = estado_jogo["no_chao"]
    olhando_direita = estado_jogo[
        "olhando_direita"
    ]

    tempo_animacao = estado_jogo[
        "tempo_animacao"
    ]

    vel_animacao = estado_jogo[
        "vel_animacao"
    ]

    tempo_pouso = estado_jogo[
        "tempo_pouso"
    ]


    # =====================================================
    # BOTÃO VOLTAR — SOMENTE NO GAMEPLAY
    # =====================================================

    botao_voltar = pygame.Rect(
        int(LARGURA * 0.035),
        int(ALTURA * 0.045),
        int(LARGURA * 0.16),
        int(ALTURA * 0.075)
    )

    # =====================================================
    # LOOP PRINCIPAL DO JOGO
    # =====================================================

    voltar_para_menu = False
    transicao_maca = False
    pagina_branca = False

    while not voltar_para_menu:

        tempo_atual = pygame.time.get_ticks()
        mouse_pos = pygame.mouse.get_pos()

        # -------------------------------------------------
        # FUNDO
        # -------------------------------------------------

        tela.blit(
            fundo,
            (0, 0)
        )

        # Maçã dourada brilhante no centro da árvore; cresce no hover.
        maca_centro = (int(LARGURA * .57), int(ALTURA * .39))
        maca_hover = pygame.Rect(maca_centro[0]-int(min(LARGURA, ALTURA)*.07), maca_centro[1]-int(min(LARGURA, ALTURA)*.09), int(min(LARGURA, ALTURA)*.14), int(min(LARGURA, ALTURA)*.18)).collidepoint(mouse_pos)
        maca_rect = desenhar_maca_dourada(
            tela, maca_centro, int(min(LARGURA, ALTURA) * .075),
            hover=maca_hover, tempo=tempo_atual
        )

        # -------------------------------------------------
        # FOLHAS PIXELADAS
        # -------------------------------------------------

        # -------------------------------------------------
        # BOTÃO VOLTAR COM HOVER
        # -------------------------------------------------

        hover_voltar = (
            botao_voltar.collidepoint(
                mouse_pos
            )
        )

        desenhar_botao_jogo_referencia(
            tela,
            botao_voltar,
            "VOLTAR",
            hover=hover_voltar,
            seta=False
        )
        # Seta verde apontada para a esquerda, dentro da placa VOLTAR.
        ax = botao_voltar.left + int(botao_voltar.width * .16)
        ay = botao_voltar.centery
        pts_voltar = [(ax+13, ay-8), (ax, ay-8), (ax, ay-15),
                      (ax-18, ay), (ax, ay+15), (ax, ay+8), (ax+13, ay+8)]
        pygame.draw.polygon(tela, (35, 17, 5), [(xx+2, yy+3) for xx, yy in pts_voltar])
        pygame.draw.polygon(tela, (121, 184, 42), pts_voltar)
        pygame.draw.rect(tela, (157, 218, 69), (ax-8, ay-4, 8, 3))

        # -------------------------------------------------
        # EVENTOS
        # -------------------------------------------------

        for evento in pygame.event.get():

            if evento.type == pygame.QUIT:

                pygame.quit()
                sys.exit()

            if evento.type == pygame.KEYDOWN:

                if evento.key == pygame.K_ESCAPE:

                    pygame.quit()
                    sys.exit()

                if evento.key in [
                    pygame.K_SPACE,
                    pygame.K_UP
                ]:

                    if no_chao:

                        vel_y = forca_pulo
                        no_chao = False

            if evento.type == pygame.MOUSEBUTTONDOWN:

                if evento.button == 1:

                    if maca_rect.collidepoint(evento.pos):
                        transicao_maca = True
                        inicio_transicao = pygame.time.get_ticks()
                        duracao_transicao = 900
                        while pygame.time.get_ticks() - inicio_transicao < duracao_transicao:
                            decorrido = pygame.time.get_ticks() - inicio_transicao
                            progresso = decorrido / duracao_transicao
                            tela.blit(fundo, (0, 0))
                            tam = int(min(LARGURA, ALTURA) * (.08 + progresso * 1.6))
                            desenhar_maca_dourada(tela, (LARGURA//2, ALTURA//2), tam, hover=True, tempo=decorrido)
                            # A imagem branca invade a tela conforme entramos na maçã.
                            branco = pygame.Surface((LARGURA, ALTURA))
                            branco.fill((255, 255, 255))
                            branco.set_alpha(int(255 * max(0, (progresso - .45) / .55)))
                            tela.blit(branco, (0, 0))
                            pygame.display.flip()
                            relogio.tick(60)
                        # Página de destino provisória: branca, aguardando conteúdo futuro.
                        tela.fill((255, 255, 255))
                        pygame.display.flip()
                        aguardando_pagina = True
                        while aguardando_pagina:
                            for ev_pagina in pygame.event.get():
                                if ev_pagina.type == pygame.QUIT:
                                    pygame.quit(); sys.exit()
                                if ev_pagina.type == pygame.KEYDOWN and ev_pagina.key == pygame.K_ESCAPE:
                                    aguardando_pagina = False
                                    voltar_para_menu = True
                                if ev_pagina.type == pygame.MOUSEBUTTONDOWN and ev_pagina.button == 1:
                                    aguardando_pagina = False
                                    voltar_para_menu = True
                            tela.fill((255, 255, 255))
                            pygame.display.flip()
                            relogio.tick(60)

                    if botao_voltar.collidepoint(
                        evento.pos
                    ):

                        voltar_para_menu = True

                        tempo_inicio_oi = (
                            pygame.time.get_ticks()
                        )

                        mensagem_bloqueado = False

        # -------------------------------------------------
        # TECLAS
        # -------------------------------------------------

        teclas = pygame.key.get_pressed()

        movendo = False

        abaixado = teclas[
            pygame.K_DOWN
        ]

        # -------------------------------------------------
        # MOVIMENTO
        # -------------------------------------------------

        if not abaixado:

            if teclas[pygame.K_LEFT]:

                if x > 0:

                    x -= vel_x

                    movendo = True

                    olhando_direita = False

            if teclas[pygame.K_RIGHT]:

                if x < LARGURA - TAMANHO:

                    x += vel_x

                    movendo = True

                    olhando_direita = True

        # -------------------------------------------------
        # FÍSICA
        # -------------------------------------------------

        vel_y += gravidade
        y += vel_y

        # -------------------------------------------------
        # CHÃO
        # -------------------------------------------------

        if y >= chao:

            if not no_chao:

                tempo_pouso = 10

            y = chao

            vel_y = 0

            no_chao = True

        # -------------------------------------------------
        # ESTADO
        # -------------------------------------------------

        if abaixado and no_chao:

            estado = "abaixado"

        elif not no_chao:

            if vel_y < -2:

                estado = "pulo"

            elif vel_y > 2:

                estado = "caindo"

            else:

                estado = "preparar"

        else:

            if tempo_pouso > 0:

                estado = "caida"

                tempo_pouso -= 1

            elif movendo:

                estado = "walk"

            else:

                estado = "idle"

        # -------------------------------------------------
        # DIREÇÃO
        # -------------------------------------------------

        if olhando_direita:

            sufixo = "_dir"

        else:

            sufixo = "_esq"

        # -------------------------------------------------
        # IMAGEM
        # -------------------------------------------------

        if estado == "walk":

            tempo_animacao += vel_animacao

            frames = avatar_escolhido[
                "walk" + sufixo
            ]

            quantidade_frames = len(frames)

            if quantidade_frames <= 0:

                quantidade_frames = 1

            if tempo_animacao >= quantidade_frames:

                tempo_animacao = 0

            imagem = frames[
                int(tempo_animacao)
            ]

        else:

            imagem = avatar_escolhido[
                estado + sufixo
            ]

        # -------------------------------------------------
        # PERSONAGEM
        # -------------------------------------------------

        tamanho_imagem = (
            imagem.get_height()
        )

        rect = imagem.get_rect(
            midbottom=(
                x + TAMANHO // 2,
                y + tamanho_imagem
            )
        )

        tela.blit(
            imagem,
            rect
        )

        # -------------------------------------------------
        # ATUALIZAR TELA
        # -------------------------------------------------

        pygame.display.flip()

        relogio.tick(60)

