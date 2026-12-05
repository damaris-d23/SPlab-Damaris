package ro.damaris.menubuilder.models;

import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Getter
@Setter
@NoArgsConstructor
public class DrinkPhotoProxy extends BaseElement {

    private String imageUrl;
    private DrinkPhoto realPhoto;

    public DrinkPhotoProxy(String imageUrl) {
        this.imageUrl = imageUrl;
    }

    public DrinkPhoto loadPhoto() {
        if (realPhoto == null) {
            realPhoto = new DrinkPhoto(imageUrl);
        }
        return realPhoto;
    }

    @Override
    public void print(String indent) {
        loadPhoto().print(indent);
    }
}
