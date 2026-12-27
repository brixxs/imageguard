"""Synthetic tests only, never human observations."""
import copy
import unittest
from unittest.mock import patch
from pathlib import Path
import json
import observers as o

def session(hit=True):
    return {'format':'brixxs-imageguard-visibility-v2','set':'contour','task':'match',
            'sourcePixels':[640,640], 'assets':'research/contour/captures/{object}-{clean,medium}.png',
            'answers':[dict(trial=i,object=obj,chosen='A' if hit else 'B',match='A',edited='B',
                            correct=hit,correctAnswer='A',referenceViews=1,finalView='fit',
                            viewModesUsed=['fit'],referenceViewModesUsed=['fit'],confidence='guess')
                       for i,obj in enumerate(o.OBJECTS,1)],'score':{'correct':4 if hit else 0}}

class TestTrial(unittest.TestCase):
    def test_design(self):
        plan=o.design()
        self.assertEqual((plan['lower'],plan['upper']),(1188,1312))
        self.assertAlmostEqual(sum(o.mass(.5)),1.,places=8)
        self.assertGreater(plan['lower_bound_all_at_chance'],.95)

    def test_corruption(self):
        s=session()
        self.assertEqual(sum(o.decode(s).values()),4)
        for key,value in [('chosen','B'),('object','trainer'),('correctAnswer','B'),
                          ('finalView','native'),('referenceViews',0)]:
            x=copy.deepcopy(s)
            x['answers'][0][key]=value
            with self.assertRaises(ValueError):o.decode(x)
        s['set']='field'
        with self.assertRaises(ValueError):o.decode(s)

    def test_aggregate(self):
        good,bad=map(lambda b:json.dumps(session(b)),[True,False])
        files=[str(i) for i in range(o.N)]
        def read(path):
            if path.name=='roster':return json.dumps(files)
            return good if int(path.name)<1250 else bad
        with patch.object(Path,'read_text',read),patch.object(Path,'resolve',lambda p,strict:p):
            self.assertTrue(o.analyze(Path('roster'))['all_within_margin'])
            files[-62:]=[None]*62
            self.assertTrue(o.analyze(Path('roster'))['all_within_margin'])
            files[-63]=None
            self.assertFalse(o.analyze(Path('roster'))['all_within_margin'])
            files[1]=files[0]
            with self.assertRaises(ValueError):o.analyze(Path('roster'))

if __name__=='__main__':unittest.main()
