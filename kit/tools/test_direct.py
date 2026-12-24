import unittest,tempfile
from pathlib import Path
from PIL import Image
from direct import plan
from quality import scan

script="""KARAKTER:
- Raka: tamu
NASKAH:
[01] NARATOR
Pagi.
(Visual: Jendela
terbuka.)
[02] BATIN - RAKA
Wah!
[03] NONVERBAL
(Aksi: Raka mengambil buku.)
[04] MONOLOG - RAKA
Halo.
[05] RAKA
Siapa?
ENDING:
Diam."""
words=[[0,.4,'pagi'],[.4,.9,'Wah'],[1.4,1.8,'Halo'],[2,2.5,'Siapa']]
class TestPlan(unittest.TestCase):
    def test_speech(self):
        result=plan(script,90,words,'Pagi.\nWah! Halo. Siapa?')
        shots=result['timeline']['shots']
        self.assertEqual([s['lip'] for s in shots],[False,False,False,True,True])
        self.assertEqual([s['start'] for s in shots],[0,12,27,42,60])
        self.assertEqual(shots[2]['direction']['motion'],['pick'])
        self.assertEqual(shots[0]['notes']['visual'],['Jendela terbuka.'])
        self.assertEqual(result['spoken'],'Pagi. Wah! Halo. Siapa?')
    def test_reject(self):
        for old,new in [('[02]','[12]'),('NONVERBAL','NONVERBAL\nHei'),('Visual:','Salah:'),('BATIN - RAKA','BATIN - BUDI')]:
            with self.subTest(new=new), self.assertRaises(ValueError):plan(script.replace(old,new),90)
        with self.assertRaises(ValueError):plan(script,90,voice='Pagi! Wah! Halo. Siapa?')
        with self.assertRaises(ValueError):plan(script,90,words[:-1])
        with self.assertRaises(ValueError):plan(script,90,words[::-1])
    def test_estimates(self):
        self.assertTrue(plan(script,90)['continuity']['warnings'])
        result=plan('[01] NARATOR\nHai',30,[{'s':0,'e':.85,'w':'Hai'}],estimate=True)
        self.assertTrue(result['continuity']['warnings'])
    def test_bad_pixels(self):
        with tempfile.TemporaryDirectory() as tmp:
            folder=Path(tmp)
            Image.new('RGB',(90,160)).save(folder/'f0000.jpg')
            Image.new('RGB',(45,80),'red').save(folder/'f0001.jpg')
            report=scan(folder,plan('[01] NONVERBAL\n(Aksi: uji)',3)['timeline'],expected=(90,160))
            self.assertEqual([e[0] for e in report['errors']],[0,1,2])
    def test_directed_stress(self):
        shot=plan('[01] NONVERBAL\n(Aksen: bintang)',30)['timeline']['shots'][0]
        self.assertEqual(shot['notes']['aksen'],['bintang'])
    def test_local_reference_change(self):
        from regression import compare
        with tempfile.TemporaryDirectory() as tmp:
            a=Path(tmp)/'a'
            b=Path(tmp)/'b'
            a.mkdir()
            b.mkdir()
            img=Image.new('RGB',(90,160),'black')
            img.save(a/'f0000.jpg')
            img.save(b/'f0000.jpg')
            self.assertEqual(compare(a,b,[0],8),[])
            img.paste('red',(0,0,10,10))
            img.save(b/'f0000.jpg')
            self.assertEqual(compare(a,b,[0],8)[0][0],0)
if __name__=='__main__': unittest.main()
