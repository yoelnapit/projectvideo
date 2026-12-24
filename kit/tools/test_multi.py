import tempfile,unittest
from pathlib import Path
from unittest.mock import patch
import numpy as np
import multi
from direct import parse,plan

script="""JUDUL: Contoh
KARAKTER:
- Sari: penjaga
NASKAH:
[01] NARATOR
ID: Di sini.
EN: Right here.
(Aksi: Menoleh.)
[02] BATIN - SARI
ID: Apa?
EN: What?
[03] NONVERBAL
(Aksi: Menunggu.)
[04] MONOLOG - SARI
ID: Halo!
EN: Hi there!
[05] SARI
ID: Ya.
EN: Yes.
ENDING:
Tamat."""

class Multi(unittest.TestCase):
    def test_modes(self):
        scripts=multi.split_script(script,['id','en'])
        a=parse(scripts['en'])[2]
        self.assertEqual([s['mode'] for s in a],['narator','batin','nonverbal','monolog','dialog'])
        self.assertEqual([s['text'] for s in a],['Right here.','What?','','Hi there!','Yes.'])
        self.assertIn('(Aksi: Menoleh.)',scripts['id'])
    def test_bad_input(self):
        for text in [script.replace('EN: What?',''),script.replace('ID: Halo!','EN: Halo!'),
                     script.replace('ID: Ya.','Ya.'), script.replace('ID: Ya.','FR: Oui.'),
                     script.replace('[03] NONVERBAL','[03] NONVERBAL\nID: ya')]:
            with self.subTest(text=text),self.assertRaises(ValueError):
                multi.split_script(text,['id','en'])
    def test_alignment(self):
        data={'characters':list('A b'),'character_start_times_seconds':[0,.1,.2],
              'character_end_times_seconds':[.1,.2,.3]}
        self.assertEqual(multi.alignment({'alignment':data})[0],[[0,.1,'A'],[.2,.3,'b']])
        data['character_start_times_seconds'][1]=.8
        with self.assertRaises(ValueError):multi.alignment(data)
    def test_estimate(self):
        y=np.r_[np.zeros(4800),np.ones(24000),np.zeros(24000),np.ones(24000)]
        words=multi.estimate('halo halo',y)
        self.assertAlmostEqual(words[0][0],.1)
        self.assertGreater(words[1][0]-words[0][1],.48)
    def test_story(self):
        tracks={c:(plan(text,n),None) for (c,text),n in zip(multi.split_script(script,['id','en']).items(),[120,160])}
        multi.synchronize(tracks)
        a,b=[r[0]['timeline'] for r in tracks.values()]
        self.assertNotEqual(a['frames'],b['frames'])
        for i,j in zip(a['shots'],b['shots']):
            self.assertEqual(i['storyStart'],j['storyStart'])
            self.assertEqual(i['storyFrames'],min(i['end']-i['start'],j['end']-j['start']))
            self.assertEqual(i['direction'],j['direction'])
    def test_mismatch(self):
        with self.assertRaises(ValueError):plan('[01] NARATOR\nHalo',30,[[0,.3,'Hello']])
    def test_no_overwrite(self):
        with tempfile.TemporaryDirectory() as tmp:
            p=Path(tmp)/'out/a-ID.mp4'
            multi.frozen(p,b'approved')
            with self.assertRaises(FileExistsError): multi.export(p.parent.parent,{'id':(None,None,None)},'ffmpeg','a')
            self.assertEqual(p.read_bytes(),b'approved')
    def test_dual_failure(self):
        with tempfile.TemporaryDirectory() as tmp:
            root=Path(tmp)
            multi.frozen(root/'web/scene.mjs',b'abc')
            stages={k:(root/'production/hash',None,{'continuity':{'warnings':[]}}) for k in ['id','en']}
            def fake(plan,master,target,ffmpeg):
                if target.name.endswith('EN.mp4'):raise ValueError('blocked')
                target.write_bytes(b'candidate')
            with patch.object(multi,'produce',fake),self.assertRaises(ValueError):
                multi.export(root,stages,'ffmpeg','test')
            self.assertFalse(list((root/'out').glob('*.mp4')))
    def test_stems(self):
        y=multi.mix(np.ones(3200),2,[(np.ones(3200),.5)])
        self.assertEqual(len(y),3200)
        self.assertTrue(0<y.min()<=y.max()<32767)

if __name__=='__main__': unittest.main()
