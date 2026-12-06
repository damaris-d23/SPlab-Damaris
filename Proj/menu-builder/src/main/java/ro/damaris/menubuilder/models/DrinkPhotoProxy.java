package ro.damaris.menubuilder.models;

import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.persistence.Entity;
import jakarta.persistence.Transient;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import ro.damaris.menubuilder.visitors.MenuVisitor;

@Entity
@Getter
@Setter
@NoArgsConstructor
public class DrinkPhotoProxy extends BaseElement {

    private String imageUrl;

    @Transient
    @JsonIgnore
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

    @Override
    public void accept(MenuVisitor visitor) {
        visitor.visit(this);
    }
}
