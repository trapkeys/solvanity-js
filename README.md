# Node.js Solana Vanity Address Generator

## 1. Install Node.js (v18 or higher) and NPM

### Ubuntu/Debian

```bash
curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash -
sudo apt-get install -y nodejs
```

### MacOS

```bash
brew install node sqlite3
```

## 2. Install the dependencies

```bash
npm install
```

## 3. Run the generator

```bash
npm start
```

The program will create a vanity_keys.db SQLite database file in the current directory.

## Notes

Default threads: 8 (or all cores if your machine has less than 8)


