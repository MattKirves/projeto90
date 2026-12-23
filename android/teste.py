"""Teste num Android a sério (emulador): abre, regista, fecha, volta a abrir, exporta e abre a cópia. Dados inventados."""
import json, re, subprocess, sys, time
P, OUT = 'pt.medida', 'ecras/'

def adb(*a, **k):
    return subprocess.run(['adb', *a], capture_output=True, check=k.pop('check', True), **k).stdout

def logs():
    print('--- crash'); print(adb('logcat', '-d', '-b', 'crash', '-t', '80', check=False).decode('utf8', 'replace'))
    t = adb('logcat', '-d', '-b', 'main,system,events', check=False).decode('utf8', 'replace').split('\n')
    print('--- sistema'); print('\n'.join([x for x in t if 'pt.medida' in x or 'am_anr' in x or 'am_crash' in x or 'lowmemory' in x][-60:]))

def shot(n):
    open(f'{OUT}{n}.png', 'wb').write(adb('exec-out', 'screencap', '-p'))

def nodes():
    for _ in range(6):
        adb('shell', 'uiautomator', 'dump', '/sdcard/ui.xml', check=False)
        x = adb('shell', 'cat', '/sdcard/ui.xml', check=False).decode('utf8', 'replace')
        if '<node' in x:
            return re.findall(r'<node [^>]*>', x)
        time.sleep(2)
    return []

def find(rx, tries=8, cls=''):
    for _ in range(tries):
        for n in nodes():
            t = ' '.join(re.findall(r'(?:text|content-desc|hint)="([^"]*)"', n)).strip()
            if re.search(rx, t) and cls in n:
                a, b, c, d = map(int, re.search(r'bounds="\[(-?\d+),(-?\d+)\]\[(-?\d+),(-?\d+)\]"', n).groups())
                if d > b and c > a:
                    return (a + c) // 2, (b + d) // 2
        time.sleep(2)
    shot('erro')
    for n in nodes(): print(re.findall(r'(?:text|content-desc|class|bounds)="([^"]+)"', n))
    logs()
    sys.exit(f'não encontrei: {rx}')

def tap(rx, **k):
    x, y = find(rx, **k); adb('shell', 'input', 'tap', str(x), str(y)); time.sleep(2)

def start():
    adb('shell', 'am', 'force-stop', P); adb('shell', 'am', 'start', '-W', '-n', f'{P}/.MainActivity'); time.sleep(6)

def db():
    return json.loads(adb('exec-out', 'run-as', P, 'cat', 'files/medida.json'))

adb('shell', 'settings', 'put', 'global', 'hide_error_dialogs', '1')  # avisos do próprio emulador, que é lento
time.sleep(20)
assert 'android.permission.INTERNET' not in adb('shell', 'dumpsys', 'package', P).decode(), 'a app pede internet'
start(); find('Regista como numa mensagem', tries=20); shot('1-inicio')

sample = {'profile': {'name': 'Ana', 'mode': 'full', 'sex': 'f', 'height': 165, 'goal': 65, 'goalBF': 25},
          'entries': [{'date': f'2026-{m:02d}-10', 'weight': 78 - i * 1.6, 'waist': 88 - i * 1.5, 'hip': 108 - i, 'neck': 34} for i, m in enumerate((8, 9, 10, 11))]}
adb('shell', f'run-as {P} sh -c "mkdir -p files; cat > files/medida.json"', input=json.dumps(sample).encode())
start(); find('Massa magra'); shot('2-hoje')

tap('', cls='EditText')
adb('shell', 'input', 'text', '72,1'); time.sleep(1); shot('3-teclado')
adb('shell', 'input', 'keyevent', 'KEYCODE_ENTER'); time.sleep(2); shot('4-guardado')
assert db()['entries'][-1]['weight'] == 72.1, db()
start(); find('Massa magra'); assert len(db()['entries']) == 5; shot('5-reaberta')

tap('^ ?Gráficos'); shot('6-graficos')
tap('^ ?Registos'); shot('7-registos')
adb('shell', 'input', 'keyevent', 'KEYCODE_BACK'); time.sleep(2); find('Massa magra')  # voltar leva ao ecrã Hoje
tap('Preencher por campos'); shot('8-medidas')
adb('shell', 'input', 'keyevent', 'KEYCODE_BACK'); time.sleep(2); find('Massa magra')

tap('^ ?Ajustes')
for _ in range(3):
    adb('shell', 'input', 'swipe', '540', '1700', '540', '500', '300'); time.sleep(1)
    if any('text="Guardar cópia"' in n or 'content-desc="Guardar cópia"' in n for n in nodes()): break
shot('9-ajustes'); tap('^ ?Guardar cópia'); time.sleep(3); shot('10-exportar'); tap('^ ?(SAVE|Save|Guardar)$'); time.sleep(3)
f = adb('shell', 'find /sdcard/ -name "medida-copia*.json"', check=False).decode().split('\n')[0].strip()
if not f: shot('erro')
assert f, 'cópia não foi gravada'
assert len(json.loads(adb('exec-out', 'cat', f))['entries']) == 5
assert db()['lastBackup']; shot('11-copia-feita')
adb('shell', 'cmd', 'uimode', 'night', 'yes'); start(); find('Massa magra'); shot('12-escuro')

# telemóvel novo: abrir a cópia de segurança logo no primeiro ecrã
adb('shell', 'cmd', 'uimode', 'night', 'no'); adb('shell', 'pm', 'clear', P); start()
for _ in range(2): adb('shell', 'input', 'swipe', '540', '1700', '540', '400', '300'); time.sleep(1)
tap('Abrir uma cópia de segurança'); time.sleep(3); shot('13-escolher'); tap('^medida-copia'); time.sleep(2)
find('Massa magra'); shot('14-copia-aberta'); d = db()
assert len(d['entries']) == 5 and d['profile']['name'] == 'Ana', d
print('Android: tudo certo')
