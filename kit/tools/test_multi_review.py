import io,json,tempfile,unittest
from contextlib import redirect_stdout
from pathlib import Path
from unittest.mock import patch
from multi_review import compact_run,sample_map,summary

class Review(unittest.TestCase):
    def setUp(self):
        tmp=tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.stages={}
        for i,code in enumerate(('id','en')):
            root=Path(tmp.name)/code
            folder=root/'production'/code
            folder.mkdir(parents=True)
            frames=root/'work/full'
            frames.mkdir(parents=True)
            for f,value in enumerate((b'same',b'flag'+bytes([i]))):
                (frames/f'f{f:04d}.jpg').write_bytes(value)
            q=dict(frames=2,errors=[],samples=[0],review=[[1,'check']],verified={})
            (folder/'quality-report.json').write_text(json.dumps(q))
            s=dict(id=1,mode='monolog',speaker='A',lip=True,notes={'aksi':['wave']},
                   direction={},start=0,end=2,speech=[i,2],text=code+' line')
            self.stages[code]=(folder,None,dict(timeline=dict(samples=[0],frames=2,shots=[s]),
                                                continuity=dict(warnings=['check timing'])))
    def test_exact_only_and_flagged(self):
        data=sample_map(self.stages)
        self.assertEqual(data['images'],[[['id',0],['en',0]],[['id',1]],[['en',1]]])
        self.assertEqual(data['artReview'],'pending')
    def test_mismatch(self):
        self.stages['en'][2]['timeline']['frames']=3
        with self.assertRaises(ValueError):sample_map(self.stages)
    def test_brief(self):
        with redirect_stdout(io.StringIO()) as out:summary(self.stages)
        self.assertIn('#1 0-2/0-2 0-2/1-2',out.getvalue())
        self.assertEqual(out.getvalue().count('REVIEW'),2)
        with redirect_stdout(io.StringIO()) as out:summary(self.stages,1)
        self.assertEqual(out.getvalue().count('wave'),1)
        for code in self.stages:self.assertIn(code+' line',out.getvalue())
        with self.assertRaises(ValueError):summary(self.stages,2)
    def test_failure(self):
        folder=self.stages['en'][0]
        with patch('multi_review.subprocess.run') as run:
            run.return_value.returncode=1
            with self.assertRaisesRegex(ValueError,'en failed.*export.log'):
                compact_run('en',folder,'a','b','ffmpeg')
