const store=createReadingStore(atlas,camera(atlas.volume,atlas.home));
const reading=store.current;
const {layers,hiddenPolities}=reading;
