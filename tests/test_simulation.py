import unittest
from devices.simulation import PROFILES, advance, states


class SimulationTest(unittest.TestCase):
    def test_regulation_cycles(self):
        for room, profile in PROFILES.items():
            state = states[room].copy()
            switches = []
            for step in range(100):
                if state['co2'] >= 1000 and state['ventilation'] == 'OFF':
                    state['ventilation'] = 'ON'
                    switches.append('ON')
                if state['co2'] < 800 and state['ventilation'] == 'ON':
                    state['ventilation'] = 'OFF'
                    switches.append('OFF')
                advance(profile, state)
                self.assertTrue(0 < state['humidite'] < 100)
            self.assertEqual(switches[:4], ['ON', 'OFF', 'ON', 'OFF'])

    def test_heating(self):
        state = dict(states['B202'], chauffage='ON')
        for _ in range(8):
            advance(PROFILES['B202'], state)
        self.assertGreaterEqual(state['temperature'], 21)
