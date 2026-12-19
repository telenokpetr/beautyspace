"""Rebuild BeautySpace editing elements. Requires Pillow and FFmpeg on PATH."""
import argparse
import json
import math
from pathlib import Path
import subprocess
import numpy as np
from vendor.cinetic import fx
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[1]
FONTS = ROOT / 'apps/web/public/fonts'
PRESETS = json.loads((ROOT / 'video/templates.json').read_text(encoding='utf-8'))


def ease(value):
    value = max(0, min(1, value))
    return 1 - (1 - value) ** 3


def font(name, size):
    result = ImageFont.truetype(str(FONTS / name), max(1, int(size)))
    if name == 'Unbounded.ttf': result.set_variation_by_axes([400])
    return result


def frame_at(t, width, height, preset, transparent=False):
    scale = min(width, height)
    image = Image.new('RGBA', (width, height), (32,29,38,0 if transparent else 255))
    draw = ImageDraw.Draw(image)
    accent = (217,175,191,255)
    arrival = ease(t / .8)
    if transparent:
        x, y = width*.08, height*.75 + (1-arrival)*height*.12
        draw.rounded_rectangle((x-25,y-18,width*.83,y+height*.14),radius=18,fill=(32,29,38,235))
        draw.line((x,y,x,y+height*.10),fill=accent,width=4)
        draw.text((x+30,y),preset['title'][0],font=font('Unbounded.ttf',scale*.042),fill=accent)
        draw.text((x+30,y+height*.065),preset['subtitle'],font=font('GolosText.ttf',scale*.026),fill=(244,233,238))
        return image
    cx, cy = width/2, height*.32
    # A scent ring opens into a rosette, then releases the brand name.
    spread = ease((t-.25)/1.1)
    radius = scale*(.09+.055*spread)
    # Keep the contour continuous after the 960px master is reduced in the page.
    detail = 3
    ornament = Image.new('RGBA', (width*detail, height*detail))
    ornament_draw = ImageDraw.Draw(ornament)
    for i in range(8):
        angle = i*math.tau/8 + (1-ease(t/1.6))*.8
        px = cx+math.cos(angle)*radius*.6*spread
        py = cy+math.sin(angle)*radius*.6*spread
        r = radius*.65
        bounds = tuple(value*detail for value in (px-r,py-r,px+r,py+r))
        ornament_draw.ellipse(bounds,outline=(217,175,191,235),width=max(1,round(scale*.0045*detail)))
    ornament_draw.ellipse(tuple(value*detail for value in (cx-scale*.025,cy-scale*.025,cx+scale*.025,cy+scale*.025)),fill=accent)
    ornament = ornament.resize((width,height), Image.Resampling.LANCZOS)
    image = Image.alpha_composite(image, ornament)
    # Cinetic's compositor scatters light from the actual contour in linear light.
    rgb = np.asarray(image.convert('RGB'))
    emitter = np.asarray(ornament.getchannel('A'), dtype=np.float32) / 255
    image = Image.fromarray(fx.spill(rgb, emitter, (242,190,204), radius=scale*.018, gain=2.2)).convert('RGBA')
    draw = ImageDraw.Draw(image)
    size = scale*.064
    for line in preset['title']:
        while draw.textlength(line,font=font('Unbounded.ttf',size)) > width*.83: size -= 1
    title_font = font('Unbounded.ttf',size)
    for i,line in enumerate(preset['title']):
        settle = ease((t-.45-i*.12)/.65)
        text_width = draw.textlength(line,font=title_font)
        y = height*.54+i*size*1.35+(1-settle)*scale*.06
        draw.text(((width-text_width)/2,y),line,font=title_font,fill=(244,233,238,int(255*settle)))
    subtitle_font = font('GolosText.ttf',scale*.028)
    subtitle = preset['subtitle']
    while draw.textlength(subtitle,font=subtitle_font)>width*.85:
        subtitle_font=font('GolosText.ttf',subtitle_font.size-1)
    draw.text(((width-draw.textlength(subtitle,font=subtitle_font))/2,height*.79),subtitle,font=subtitle_font,fill=(217,175,191,int(255*ease((t-1.1)/.5))))
    # The final 1.5 seconds are a clean hold for cutting.
    return image


def render(name, width, height, fps, output, transparent=False):
    preset = PRESETS[name]
    output.parent.mkdir(parents=True,exist_ok=True)
    temporary = output.with_name(output.stem+'.partial'+output.suffix)
    command = ['ffmpeg','-hide_banner','-loglevel','error','-y','-f','rawvideo','-pix_fmt','rgba','-s',f'{width}x{height}','-r',str(fps),'-i','-','-an','-threads','2']
    if transparent:
        command += ['-c:v','prores_ks','-profile:v','4','-pix_fmt','yuva444p10le']
    else:
        command += ['-vf','scale=out_color_matrix=bt709:out_range=tv','-c:v','libx264','-preset','fast','-crf','19','-pix_fmt','yuv420p','-movflags','+faststart','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709']
    process = subprocess.Popen(command+[str(temporary)],stdin=subprocess.PIPE)
    try:
        hold = None
        for number in range(int(preset['seconds']*fps)):
            time = number/fps
            if time >= 1.8:
                if hold is None: hold = frame_at(2,width,height,preset,transparent).tobytes()
                frame = hold
            else:
                frame = frame_at(time,width,height,preset,transparent).tobytes()
            process.stdin.write(frame)
        process.stdin.close()
        if process.wait(): raise RuntimeError('FFmpeg failed')
        temporary.replace(output)
    finally:
        if process.poll() is None: process.kill(); process.wait()
        if temporary.exists(): temporary.unlink()
    print(output)


def main():
    parser=argparse.ArgumentParser()
    parser.add_argument('--web',action='store_true')
    args=parser.parse_args()
    if args.web:
        output=ROOT/'apps/web/public/motion'
        render('club',960,960,30,output/'club-loop.mp4')
        frame_at(3,960,960,PRESETS['club']).convert('RGB').save(output/'club-poster.jpg',quality=92)
    else:
        output=ROOT/'video/exports'
        render('club',1920,1080,60,output/'club-intro-16x9.mp4')
        render('event',1080,1920,60,output/'event-9x16.mp4')
        render('lower-third',1920,1080,60,output/'name-alpha.mov',True)
        frame_at(3,960,960,PRESETS['club']).convert('RGB').save(output/'preview.jpg',quality=92)


if __name__ == '__main__': main()
