// The room and a renderer joining mid-life need the same elimination clock.
export const RESPAWN_SECONDS = 5;

// Display metadata and scoring contracts shared by the room and match setup.
export const rules = {
  ctf: {name: 'Capture the Flag', limit: 3, seconds: 180},
  dm: {name: 'Deathmatch', limit: 20, seconds: 300},
  tdm: {name: 'Team Deathmatch', limit: 40, seconds: 360},
};

export const styles = ['Bastion', 'Wraith', 'Jackal'];
// Each team fields all three suits when bots occupy all eight seats.
const seats = [0, 1, 2, 1, 0, 1, 2, 2];
export const styleFor = id => seats[id % seats.length];

export const DIFFICULTIES = {easy: 'Easy', normal: 'Normal', hard: 'Hard'};
export const difficultyFor = value =>
  typeof value === 'string' && Object.hasOwn(DIFFICULTIES, value) ? value : 'easy';
